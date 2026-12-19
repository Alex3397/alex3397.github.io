const sincronizacaoFichas = (() => {
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io";
  const pasta = { Personagens: "personagens", NPCs: "npcs" };
  const chaveMeta = (id) => `sincronizacao:${id}`;
  const nomeArquivo = (nome) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

  function semPreco(valor) {
    if (Array.isArray(valor)) return valor.map(semPreco);
    if (!valor || typeof valor !== "object") return valor;
    return Object.fromEntries(Object.entries(valor)
      .filter(([chave]) => chave !== "preco").map(([chave, conteudo]) => [chave, semPreco(conteudo)]));
  }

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

  function prepararCatalogo(dados, equipamentos, inventario = typeof inventarioFicha !== "undefined"
    ? inventarioFicha : typeof module !== "undefined" && module.exports ? require("./inventario-ficha.js") : null) {
    const itens = [];
    const perdas = [];
    const adicionar = (pasta, item) => {
      if (!item.nome.trim()) return;
      const nome = nomeArquivo(item.nome);
      if (!nome) throw new Error(`O nome "${item.nome}" não pode ser usado no catálogo.`);
      itens.push({ pasta, nome, item: semPreco(item) });
    };
    const numero = (valor, campo, nome) => {
      if (valor === undefined || valor === null || valor === "") return 0;
      const n = Number(valor);
      if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${campo} inválido em "${nome}".`);
      return n;
    };
    const numeroLegado = (valor, nome) => {
      if (valor === undefined || valor === "") return 0;
      const n = Number(valor);
      if (Number.isFinite(n) && n >= 0) return n;
      perdas.push(nome);
      return 0;
    };
    const listaLegada = (valor, nome) => {
      if (valor === undefined) return [];
      if (Array.isArray(valor) && valor.every((entrada) => typeof entrada === "string")) return valor;
      perdas.push(nome);
      return [];
    };
    const dadosRitual = (expressao, nome) => {
      if (!expressao || !expressao.trim()) return { quantidade: 0, tipo: "" };
      try {
        const grupos = equipamentos.interpretarDano(expressao);
        const lados = grupos[0].lados;
        if (grupos.some((grupo) => grupo.lados !== lados)) perdas.push(nome);
        return { quantidade: grupos.filter((grupo) => grupo.lados === lados).reduce((soma, grupo) => soma + grupo.quantidade, 0), tipo: `d${lados}` };
      } catch (erro) {
        if (!(erro instanceof equipamentos.ErroDadosDano)) throw erro;
        perdas.push(nome);
        return { quantidade: 0, tipo: "" };
      }
    };
    const guardados = { armas: [], armaduras: [] };
    if (dados.inventario !== undefined) {
      if (!inventario || !inventario.valido(dados.inventario)) throw new Error("O inventário da ficha é inválido.");
      for (const [tipo, pasta] of [["mochila", "Mochilas"], ["rig", "Rigs"], ["bolsos", null]]) {
        const container = dados.inventario[tipo];
        if (!container?.equipado) continue;
        if (tipo !== "bolsos") {
          const modelo = { nome: container.nome, descricao: container.descricao, peso: container.peso,
            colunas: container.colunas, linhas: container.linhas,
            largura: container.largura === undefined ? 2 : container.largura,
            altura: container.altura === undefined ? 2 : container.altura,
            ...(container.imagem === undefined ? {} : { imagem: container.imagem }),
            ...(tipo === "rig" ? { armaduraEmbutida: container.armaduraEmbutida, reducaoDano: container.reducaoDano,
              ...(container.categoriaPeso === undefined ? {} : { categoriaPeso: container.categoriaPeso }),
              ...(container.bonusPericias === undefined ? {} : { bonusPericias: container.bonusPericias }),
              ...(container.penalidades === undefined ? {} : { penalidades: container.penalidades }) } : {}) };
          inventario.trocarModelo(null, modelo, tipo);
          adicionar(pasta, modelo);
        }
        for (const entrada of container.itens) {
          if (entrada.tipo === "item") {
            if (!inventario.itemCatalogoValido(entrada.item)) {
              throw new Error(`O item "${entrada.item.nome}" não pode ser publicado no catálogo; revise seus campos.`);
            }
            adicionar("Itens", structuredClone(entrada.item));
          } else if (entrada.tipo === "arma" || entrada.tipo === "armadura") {
            guardados[entrada.tipo === "arma" ? "armas" : "armaduras"].push(entrada.item);
          } else {
            const modeloGuardado = structuredClone(entrada.item);
            inventario.trocarModelo(null, modeloGuardado, entrada.tipo);
            adicionar(entrada.tipo === "mochila" ? "Mochilas" : "Rigs", modeloGuardado);
          }
        }
      }
    }
    for (const [tipo, pasta] of [["armas", "Armas"], ["rituais", "Rituais"], ["armaduras", "Armaduras"]]) {
      for (const original of [...(dados.equipamentos?.[tipo] || []), ...(guardados[tipo] || [])]) {
        if (!original.nome.trim()) continue;
        let item;
        const formatoAtual = tipo === "rituais" ? original.isDano !== undefined || original.isCura !== undefined
          : equipamentos.novoFormato(tipo, original);
        if (formatoAtual) {
          const modelos = {
            armas: { nome: "", descricao: "", categoria: "", pericia: "", alcance: "",
              propriedades: [], propriedadesPossiveis: [], porcentagemRouboVida: 0, peso: 0 },
            armaduras: { nome: "", descricao: "", categoria: "", equipada: false, reducaoDano: 0,
              caracteristicas: [], penalidades: [], peso: 0 },
            rituais: { nome: "", custo: 0, resistencia: { teste: "", dificuldade: 0 }, descricao: "",
              isDano: false, isCura: false, quantidadeDadosDano: 0, quantidadeDadosCura: 0,
              tipoDados: "", bonusArmadura: 0, bonusDano: 0, bonusCura: 0, efeito: "", duracao: "",
              bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 } }
          };
          item = { ...modelos[tipo], ...structuredClone(original) };
          if (tipo === "armas") item.dano = { dados: "", tipo: "", bonus: 0, ...item.dano };
        } else {
          perdas.push(original.nome);
          if (tipo === "armas") {
            item = { nome: original.nome, descricao: original.descricao || "", categoria: original.categoria || "",
              pericia: original.pericia || "", alcance: original.alcance || "",
              dano: { dados: equipamentos.dadosCombinadosLegados(original), tipo: "", bonus: 0 },
              propriedades: listaLegada(original.propriedades, original.nome),
              propriedadesPossiveis: listaLegada(original.propriedadesPossiveis, original.nome),
              porcentagemRouboVida: numeroLegado(original.porcentagemRouboVida, original.nome),
              peso: numeroLegado(original.peso, original.nome) };
          } else if (tipo === "armaduras") {
            item = { nome: original.nome, descricao: original.descricao || "", categoria: original.categoria || "",
              equipada: false, reducaoDano: numero(original.bonus, "Defesa", original.nome),
              caracteristicas: listaLegada(original.caracteristicas, original.nome),
              penalidades: listaLegada(original.penalidades, original.nome),
              peso: numeroLegado(original.peso, original.nome) };
          } else {
            const efeitos = equipamentos.efeitosRitualLegado(original);
            const dano = dadosRitual(efeitos.dano, original.nome);
            const cura = dadosRitual(efeitos.cura, original.nome);
            item = { nome: original.nome, custo: numero(original.custo, "Custo", original.nome),
              resistencia: typeof original.resistencia === "object" ? original.resistencia
                : { teste: original.resistencia || "", dificuldade: 0 },
              descricao: original.descricao || "", isDano: efeitos.temDano, isCura: efeitos.temCura,
              quantidadeDadosDano: dano.quantidade, quantidadeDadosCura: cura.quantidade,
              tipoDados: dano.tipo || cura.tipo, tipoDadosCura: cura.tipo,
              bonusArmadura: numero(original.bonusArmadura, "Bônus de armadura", original.nome),
              bonusDano: numero(original.bonusDano, "Bônus de dano", original.nome),
              bonusCura: numero(original.bonusCura, "Bônus de cura", original.nome),
              efeito: original.efeito || "", duracao: original.duracao || original.rodadas || "",
              bonusPericia: original.bonusPericia || { nome: "", bonus: 0 },
              bonusAtributo: original.bonusAtributo || { nome: "", bonus: 0 } };
          }
          for (const campo of ["imagem", "largura", "altura", ...(tipo === "armaduras" ? ["slot", "categoriaPeso", "bonusPericias"] : [])]) {
            if (original[campo] !== undefined) item[campo] = structuredClone(original[campo]);
          }
        }
        if (!equipamentos.valido({ ...equipamentos.vazio(), [tipo]: [item] })) {
          throw new Error(`O equipamento "${original.nome}" não pode ser publicado no catálogo; revise seus campos.`);
        }
        adicionar(pasta, item);
      }
    }
    for (const habilidade of dados.habilidades || []) {
      if (!habilidade.nome.trim()) continue;
      const detalhes = habilidade.detalhes;
      const campos = ["isDano", "isCura", "quantidadeDadosDano", "quantidadeDadosCura", "tipoDados",
        "bonusArmadura", "bonusDano", "bonusCura", "efeito", "duracao", "resistencia", "bonusPericia", "bonusAtributo"];
      const completo = detalhes && typeof detalhes === "object" && !Array.isArray(detalhes)
        && campos.every((campo) => Object.hasOwn(detalhes, campo))
        && [["resistencia", "teste", "dificuldade"], ["bonusPericia", "nome", "bonus"], ["bonusAtributo", "nome", "bonus"]]
          .every(([campo, primeiro, segundo]) => detalhes[campo] && typeof detalhes[campo] === "object"
            && Object.hasOwn(detalhes[campo], primeiro) && Object.hasOwn(detalhes[campo], segundo));
      if (!completo) {
        throw new Error(`Preencha e conclua os detalhes da habilidade "${habilidade.nome}" antes de sincronizar.`);
      }
      const custoTexto = habilidade.custo.trim();
      const custo = /^(\d+)\s*(?:pd)?$/i.exec(custoTexto);
      const valor = custo ? Number(custo[1]) : /^passiv[ao]$/i.test(custoTexto) ? 0
        : custoTexto === "" ? habilidade.detalhes.custo : NaN;
      if (!Number.isSafeInteger(valor) || valor < 0) throw new Error(`Custo inválido na habilidade "${habilidade.nome}".`);
      const item = { ...structuredClone(detalhes), nome: habilidade.nome, custo: valor, descricao: habilidade.descricao };
      if (!equipamentos.valido({ ...equipamentos.vazio(), rituais: [item] })) {
        throw new Error(`Detalhes inválidos na habilidade "${habilidade.nome}".`);
      }
      adicionar("Habilidades", item);
    }
    const unicos = new Map();
    const canonico = (valor) => Array.isArray(valor) ? valor.map(canonico)
      : valor && typeof valor === "object" ? Object.fromEntries(Object.keys(valor).sort().map((chave) => [chave, canonico(valor[chave])])) : valor;
    for (const entrada of itens) {
      const chave = `${entrada.pasta}/${entrada.nome}`;
      const anterior = unicos.get(chave);
      if (anterior && JSON.stringify(canonico(anterior.item)) !== JSON.stringify(canonico(entrada.item))) {
        throw new Error(`Há itens diferentes com o mesmo nome no catálogo: "${entrada.item.nome}".`);
      }
      unicos.set(chave, entrada);
    }
    return { itens: [...unicos.values()], perdas: [...new Set(perdas)] };
  }

  function criar({ armazenamento, buscar = fetch, token, escolher, confirmarNova, converterPng, validar, avisar, locks, equipamentos = typeof equipamentosFicha !== "undefined" ? equipamentosFicha : null, marcador = typeof marcadorGithub !== "undefined" ? marcadorGithub : typeof module !== "undefined" && module.exports ? require("./marcador-github.js") : null, substituir = (_id, operacao) => operacao() }) {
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

    async function publicarCatalogo(itens, confirmarSubstituicao, somenteCriar = false) {
      const pastas = new Map();
      for (const { pasta } of itens) {
        if (pastas.has(pasta)) continue;
        const arquivos = await requisicao(`/contents/rpg/equipamentos/${pasta}?ref=master`, { permitirAusente: true });
        if (arquivos !== null && !Array.isArray(arquivos)) throw new Error(`A pasta ${pasta} do catálogo é inválida.`);
        if (arquivos && arquivos.length >= 1000) throw new Error(`A pasta ${pasta} atingiu o limite de listagem do GitHub.`);
        const encontrados = (arquivos || []).map((arquivo) => ({ ...arquivo, subpasta: "" }));
        if (pasta === "Armaduras") {
          for (const subpasta of ["Capacetes", "Pernas", "Coletes"]) {
            if (!(arquivos || []).some((arquivo) => arquivo.type === "dir" && arquivo.name === subpasta)) continue;
            const filhos = await requisicao(`/contents/rpg/equipamentos/Armaduras/${subpasta}?ref=master`);
            if (!Array.isArray(filhos) || filhos.length >= 1000) throw new Error(`A pasta Armaduras/${subpasta} do catálogo é inválida ou atingiu o limite do GitHub.`);
            encontrados.push(...filhos.map((arquivo) => ({ ...arquivo, subpasta: `${subpasta}/` })));
          }
        }
        pastas.set(pasta, encontrados);
      }
      const normalizar = (nome) => nomeArquivo(nome.replace(/\.json$/i, ""));
      const publicacoes = [];
      for (const entrada of itens) {
        const encontrados = pastas.get(entrada.pasta).filter((arquivo) => arquivo.type === "file"
          && typeof arquivo.name === "string" && /\.json$/i.test(arquivo.name) && normalizar(arquivo.name) === entrada.nome);
        if (encontrados.length > 1) throw new Error(`Mais de um arquivo corresponde a "${entrada.item.nome}" no catálogo ${entrada.pasta}.`);
        if (encontrados[0]?.name.includes("/")) throw new Error(`Nome de arquivo inválido no catálogo ${entrada.pasta}.`);
        const subpasta = encontrados.length ? encontrados[0].subpasta : (entrada.pasta === "Armaduras"
          ? { cabeca: "Capacetes/", pernas: "Pernas/" }[entrada.item.slot] || "" : "");
        const arquivo = `rpg/equipamentos/${entrada.pasta}/${subpasta}${encontrados[0]?.name || `${entrada.nome}.json`}`;
        const info = await metadadosArquivo(arquivo);
        if (info && (info.type !== "file" || !/^[a-f0-9]{40}$/i.test(info.sha))) {
          throw new Error(`Metadados inválidos para ${arquivo}.`);
        }
        if (info && somenteCriar) throw new Error(`Já existe um recurso com este nome em ${arquivo}. Edite-o pelo catálogo.`);
        const bytes = new TextEncoder().encode(`${JSON.stringify(semPreco(entrada.item), null, 2)}\n`);
        if (!info || info.sha !== await hashGit(bytes)) publicacoes.push({ arquivo, bytes, sha: info?.sha });
      }
      for (const publicacao of publicacoes) {
        if (publicacao.sha && confirmarSubstituicao && !await confirmarSubstituicao(publicacao.arquivo)) {
          throw new Error("Publicação cancelada; o arquivo existente foi preservado.");
        }
        const resultado = await gravar(publicacao.arquivo, publicacao.bytes, publicacao.sha);
        if (resultado.content?.sha !== await hashGit(publicacao.bytes)) {
          throw new Error(`O GitHub não confirmou o conteúdo de ${publicacao.arquivo}`);
        }
      }

    }

    async function publicarItemCatalogo(pastaItem, item, confirmarSubstituicao, { somenteCriar = false } = {}) {
      if (!["Itens", "Armas", "Armaduras", "Rituais", "Habilidades", "Mochilas", "Rigs"].includes(pastaItem)
          || !item || typeof item.nome !== "string" || !item.nome.trim()) {
        throw new Error("O item ou a pasta do catálogo é inválido.");
      }
      const nome = nomeArquivo(item.nome);
      if (!nome) throw new Error("O nome não pode ser usado no catálogo.");
      if (typeof confirmarSubstituicao !== "function") throw new Error("A confirmação de substituição é necessária.");
      if (!locks || typeof locks.request !== "function") {
        throw new Error("Este navegador não oferece proteção contra gravações simultâneas. Use um navegador atualizado.");
      }
      return locks.request("sincronizacao-fichas-github", () =>
        publicarCatalogo([{ pasta: pastaItem, nome, item }], confirmarSubstituicao, somenteCriar));
    }

    async function publicarImagemCatalogo(bytes, tipo) {
      const extensoes = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
      if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 3 * 1024 * 1024 || !extensoes[tipo]) {
        throw new Error("Escolha uma imagem PNG, JPEG, WebP ou GIF de até 3 MB.");
      }
      if (!locks || typeof locks.request !== "function") {
        throw new Error("Este navegador não oferece proteção contra gravações simultâneas. Use um navegador atualizado.");
      }
      return locks.request("sincronizacao-fichas-github", async () => {
        const caminho = `imagens/itens/catalogo/recurso-${await hash("SHA-256", bytes)}.${extensoes[tipo]}`;
        const arquivo = `rpg/${caminho}`;
        const info = await metadadosArquivo(arquivo);
        const sha = await hashGit(bytes);
        if (info && (info.type !== "file" || info.sha !== sha)) throw new Error("A imagem existente no destino não corresponde ao arquivo selecionado.");
        if (!info) {
          const resultado = await gravar(arquivo, bytes);
          if (resultado.content?.sha !== sha) throw new Error("O GitHub não confirmou a imagem do catálogo.");
        }
        return caminho;
      });
    }

    function validarOrigemCatalogo(pastaItem, origem, anterior, confirmar) {
      const pastas = ["Itens", "Armas", "Armaduras", "Rituais", "Habilidades", "Mochilas", "Rigs"];
      const partes = typeof origem === "string" ? origem.split("/") : [];
      const subpastaValida = partes.length === 2 || (pastaItem === "Armaduras" && partes.length === 3
        && ["Capacetes", "Pernas", "Coletes"].includes(partes[1]));
      if (!pastas.includes(pastaItem) || partes[0] !== pastaItem || !subpastaValida
          || !/^[^/\\]+\.json$/i.test(partes[partes.length - 1])
          || !anterior || typeof anterior !== "object" || typeof confirmar !== "function") {
        throw new Error("O recurso ou o caminho original do catálogo é inválido.");
      }
      if (!locks || typeof locks.request !== "function") {
        throw new Error("Este navegador não oferece proteção contra gravações simultâneas. Use um navegador atualizado.");
      }
    }

    async function verificarItemCatalogo(origem, anterior) {
        const arquivo = `rpg/equipamentos/${origem}`;
        const info = await metadadosArquivo(arquivo);
        if (!info || info.type !== "file" || !/^[a-f0-9]{40}$/i.test(info.sha)) {
          throw new Error("O arquivo original não foi encontrado ou seus metadados são inválidos. Atualize o catálogo.");
        }
        const blob = await requisicao(`/git/blobs/${info.sha}`);
        if (blob.encoding !== "base64" || typeof blob.content !== "string") {
          throw new Error("O conteúdo remoto do recurso é ilegível.");
        }
        const bytesRemotos = bytesBase64(blob.content);
        if (await hashGit(bytesRemotos) !== info.sha) throw new Error("O conteúdo remoto não corresponde à versão informada pelo GitHub.");
        const remoto = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytesRemotos));
        const canonico = (valor) => Array.isArray(valor) ? valor.map(canonico)
          : valor && typeof valor === "object" ? Object.fromEntries(Object.keys(valor).sort().map((chave) => [chave, canonico(valor[chave])])) : valor;
        if (JSON.stringify(canonico(remoto)) !== JSON.stringify(canonico(anterior))) {
          throw new Error("O recurso mudou no GitHub desde o carregamento. Atualize o catálogo antes de continuar.");
        }
        return { arquivo, sha: info.sha };
    }

    async function atualizarItemCatalogo(pastaItem, origem, anterior, item, confirmarSubstituicao) {
      validarOrigemCatalogo(pastaItem, origem, anterior, confirmarSubstituicao);
      if (!item || typeof item !== "object") throw new Error("O recurso do catálogo é inválido.");
      return locks.request("sincronizacao-fichas-github", async () => {
        const { arquivo, sha } = await verificarItemCatalogo(origem, anterior);
        const bytes = new TextEncoder().encode(`${JSON.stringify(semPreco(item), null, 2)}\n`);
        if (await hashGit(bytes) === sha) return;
        if (!await confirmarSubstituicao(arquivo)) throw new Error("Publicação cancelada; o arquivo existente foi preservado.");
        const resultado = await gravar(arquivo, bytes, sha);
        if (resultado.content?.sha !== await hashGit(bytes)) throw new Error(`O GitHub não confirmou o conteúdo de ${arquivo}.`);
      });
    }

    async function removerItemCatalogo(pastaItem, origem, anterior, confirmarRemocao) {
      validarOrigemCatalogo(pastaItem, origem, anterior, confirmarRemocao);
      return locks.request("sincronizacao-fichas-github", async () => {
        const { arquivo, sha } = await verificarItemCatalogo(origem, anterior);
        if (!await confirmarRemocao(arquivo)) throw new Error("Remoção cancelada; o arquivo foi preservado.");
        const resultado = await requisicao(`/contents/${arquivo.split("/").map(encodeURIComponent).join("/")}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: `Remover ${arquivo}`, sha, branch: "master" })
        });
        if (resultado.content !== null || !/^[a-f0-9]{40}$/i.test(resultado.commit?.sha || "")) {
          throw new Error("O GitHub não confirmou a remoção. Atualize o catálogo antes de tentar novamente.");
        }
      });
    }

    async function publicarRetrato(retrato, tipoFicha, nomePersonagem) {
      if (typeof retrato === "string" && /^(?:imagensPersonagens|imagens\/(?:personagens|npcs))\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(retrato)) {
        retrato = await baixarRetrato(retrato);
      }
      if (!retrato || !/^data:/i.test(retrato)) return retrato;
      const nome = nomeArquivo(nomePersonagem).replace(/_/g, "-").slice(0, 100).replace(/-+$/, "");
      if (!nome) throw new Error("Informe um nome válido para publicar o retrato.");
      const png = await converterPng(retrato);
      if (!(png instanceof Uint8Array) || png.length < 8
          || ![137, 80, 78, 71, 13, 10, 26, 10].every((valor, indice) => png[indice] === valor)) {
        throw new Error("Não foi possível converter o retrato em PNG.");
      }
      const nomeImagem = `${nome}-${await hash("SHA-256", png)}.png`;
      const diretorio = `imagens/${tipoFicha === "npc" ? "npcs" : "personagens"}`;
      const arquivo = `rpg/${diretorio}/${nomeImagem}`;
      const existente = await metadadosArquivo(arquivo);
      if (existente) {
        if (existente.type !== "file" || existente.sha !== await hashGit(png)) {
          throw new Error("Já existe uma imagem diferente no destino do retrato; a ficha não foi publicada.");
        }
      } else {
        const resultado = await gravar(arquivo, png);
        if (resultado.content?.sha !== await hashGit(png)) {
          throw new Error("O GitHub não confirmou o conteúdo do retrato; a ficha não foi publicada.");
        }
      }
      return `${diretorio}/${nomeImagem}`;
    }

    async function baixarRetrato(retrato) {
      if (typeof retrato !== "string" || !/^(?:imagensPersonagens|imagens\/(?:personagens|npcs))\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(retrato)) return retrato;
      const migrado = retrato.replace(/^imagensPersonagens\//i, "imagens/npcs/");
      let info = await metadadosArquivo(`rpg/${migrado}`);
      if (!info && migrado !== retrato) info = await metadadosArquivo(`rpg/${retrato}`);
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
        let escolhidoLocal = false;
        if (remoto && (meta.sha !== remoto.sha || !meta.fingerprint)) {
          remoto = await lerRemoto(infoRemota);
          await armazenamento.salvar(`conflito-sincronizacao:${id}`, {
            data: new Date().toISOString(), local: dados, remoto: remoto.dados, sha: remoto.sha
          });
          const motivo = meta.sha && meta.fingerprint ? "alterada" : "sem-referencia";
          // Com o marcador ativo no GitHub (rpg/usar-dados-github.json), a versão remota é obrigatória e dispensa a decisão do usuário.
          const forcado = Boolean(marcador && await marcador.obrigatorio({ buscar, token }));
          const decisao = forcado ? "importar" : await escolher({ id, origem: meta.origem, local: dados, remoto: remoto.dados, motivo });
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
                fingerprint: await fingerprint(copia), confirmada: true,
                retratos: /^imagensPersonagens\//i.test(remoto.dados.retrato || "") ? 0 : 2
              }, { apagarBackups: forcado });
            });
            avisar("A ficha do GitHub foi importada. A versão local anterior foi guardada nos backups.");
            return;
          }
          if (decisao === "remoto") {
            const copia = { ...remoto.dados, retrato: await baixarRetrato(remoto.dados.retrato), origemRepositorio: meta.origem };
            const novoId = armazenamento.novoId();
            await armazenamento.escolherVersaoRemota(id, novoId, copia, {
              ativo: true, origem: meta.origem, sha: remoto.sha,
              fingerprint: await fingerprint(copia), confirmada: true,
              retratos: /^imagensPersonagens\//i.test(remoto.dados.retrato || "") ? 0 : 2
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
          escolhidoLocal = true;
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
        const fichaIgual = remoto && !escolhidoLocal && meta.sha === remoto.sha
          && meta.fingerprint === hashLocal && meta.retratos === 2;
        const avisoPerdas = (perdas) => perdas?.length
          ? ` Itens antigos convertidos com possível perda de dados no catálogo: ${perdas.join(", ")}. Os dados originais continuam na ficha.` : "";
        if (fichaIgual && meta.catalogo === 2 && !iniciar) {
          avisar(`Ficha sincronizada com o GitHub.${avisoPerdas(meta.perdasCatalogo)}`);
          return;
        }
        if (!equipamentos) throw new Error("O módulo de equipamentos não está disponível para sincronização.");
        const catalogo = prepararCatalogo(dados, equipamentos);
        const retrato = fichaIgual ? null : await publicarRetrato(dados.retrato, dados.tipoFicha, dados.identificacao.nome);
        try {
          await publicarCatalogo(catalogo.itens);
        } catch (erro) {
          throw new Error(`Não foi possível publicar o catálogo: ${erro.message}. Alguns arquivos do catálogo podem já ter sido atualizados; tente novamente.`);
        }
        let sha = remoto?.sha;
        if (!fichaIgual) {
          const publicacao = { ...dados, retrato, origemRepositorio: meta.origem };
          const conteudo = new TextEncoder().encode(`${JSON.stringify(semPreco(publicacao), null, 2)}\n`);
          let resultado;
          try {
            resultado = await gravar(arquivo, conteudo, remoto?.sha);
          } catch (erro) {
            throw new Error(`Não foi possível publicar a ficha: ${erro.message}. Os arquivos do catálogo podem já ter sido atualizados.`);
          }
          sha = resultado.content?.sha;
        }
        if (!sha || !/^[a-f0-9]{40}$/i.test(sha)) throw new Error("O GitHub não confirmou a versão salva. Verifique a ficha remota antes de tentar novamente.");
        await armazenamento.salvar(chaveMeta(id), { ...meta, sha, fingerprint: hashLocal, confirmada: true,
          catalogo: 2, retratos: 2, perdasCatalogo: catalogo.perdas });
        const atual = await armazenamento.ler(id);
        if (atual && await fingerprint(atual) !== hashLocal) {
          avisar("Uma versão foi enviada; alterações mais recentes continuam pendentes.");
          return { pendente: true };
        }
        avisar(`Ficha, imagens e catálogo sincronizados com o GitHub.${avisoPerdas(catalogo.perdas)}`);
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

    return { executar, desativar, publicarItemCatalogo, atualizarItemCatalogo, removerItemCatalogo, publicarImagemCatalogo };
  }

  return { criar, prepararCatalogo, semPreco, base64, bytesBase64, hashGit };
})();

if (typeof module !== "undefined" && module.exports) module.exports = sincronizacaoFichas;
