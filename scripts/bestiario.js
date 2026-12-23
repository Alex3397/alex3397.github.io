const bestiarioRepositorio = (() => {
  const endereco = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/bestiario/criaturas.json";
  const enderecoImagens = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/";
  const atributos = ["fisico", "mente", "emocao"];
  const pericias = ["acrobacia", "animais", "aptidao", "atletismo", "bruxaria", "carisma", "crime", "disciplina", "enganacao", "furtividade", "inspecionar", "intimidar", "intuicao", "luta", "medicina", "oficio", "percepcao", "pontaria", "sobrevivencia", "vigor"];
  const ehObjeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
  const inteiro = (valor, minimo) => Number.isSafeInteger(valor) && valor >= minimo;
  const dadoValido = (valor) => Number.isInteger(valor) && valor >= 2 && valor <= 20 && valor % 2 === 0;

  function grupoValido(valores, nomes) {
    return ehObjeto(valores) && Object.keys(valores).length === nomes.length && nomes.every((nome) => dadoValido(valores[nome]));
  }

  // Perícias que a criatura não usa ficam ausentes do objeto.
  function periciasValidas(valores) {
    return ehObjeto(valores) && Object.entries(valores).every(([nome, valor]) => pericias.includes(nome) && dadoValido(valor));
  }

  function habilidadeValida(habilidade) {
    return ehObjeto(habilidade) && typeof habilidade.nome === "string" && habilidade.nome.trim() !== ""
      && typeof habilidade.custo === "string" && typeof habilidade.descricao === "string"
      && (habilidade.detalhes === undefined || ehObjeto(habilidade.detalhes));
  }

  // As fases ficam dentro da ficha do chefe (não aparecem na lista do bestiário). A fase seguinte entra quando a vida da anterior chega a zero.
  function faseValida(fase) {
    return ehObjeto(fase) && !["id", "chefe", "fases", "recompensas"].some((campo) => campo in fase)
      && imagemValida(fase.imagem) && criaturaValida(fase);
  }

  function fasesValidas(fases) {
    return Array.isArray(fases) && fases.length <= 10 && fases.every(faseValida);
  }

  // Recompensa é uma referência a um item do catálogo (tipo + nome); itens não são criados na ficha da criatura.
  function recompensasValidas(recompensas) {
    return Array.isArray(recompensas) && recompensas.length <= 30 && recompensas.every((r) => ehObjeto(r)
      && Object.keys(r).every((campo) => ["tipo", "nome", "quantidade"].includes(campo))
      && typeof r.tipo === "string" && r.tipo.trim() && typeof r.nome === "string" && r.nome.trim()
      && inteiro(r.quantidade, 1) && r.quantidade <= 99);
  }

  // IA de combate: ações liberadas (nomes) e melhor distância do alvo em casas.
  function iaValida(ia) {
    return ehObjeto(ia) && Object.keys(ia).every((campo) => ["acoes", "distancia", "invocacoes"].includes(campo))
      && (ia.acoes === undefined || (Array.isArray(ia.acoes) && ia.acoes.length <= 60 && ia.acoes.every((n) => typeof n === "string" && n.length <= 120)))
      && (ia.distancia === undefined || (Number.isSafeInteger(ia.distancia) && ia.distancia >= 1 && ia.distancia <= 30))
      && (ia.invocacoes === undefined || (Array.isArray(ia.invocacoes) && ia.invocacoes.length <= 60
        && new Set(ia.invocacoes.map((i) => i?.nome)).size === ia.invocacoes.length
        && ia.invocacoes.every((i) => ehObjeto(i) && Object.keys(i).every((k) => ["nome", "gatilho", "equipamentosClone", "habilidadesClone", "morreAoInvocar"].includes(k))
          && typeof i.nome === "string" && i.nome.trim() && i.nome.length <= 120
          && (i.gatilho === undefined || ["acao", "primeiroDano"].includes(i.gatilho))
          && (i.equipamentosClone === undefined || ["todos", "armaPrincipal", "nenhum"].includes(i.equipamentosClone))
          && (i.habilidadesClone === undefined || ["copiar", "nenhuma"].includes(i.habilidadesClone))
          && (i.morreAoInvocar === undefined || typeof i.morreAoInvocar === "boolean"))));
  }

  function criaturaValida(criatura) {
    return ehObjeto(criatura)
      && ["nome"].every((campo) => typeof criatura[campo] === "string" && criatura[campo].trim())
      && typeof criatura.descricao === "string"
      && (criatura.retratoEspelhado === undefined || typeof criatura.retratoEspelhado === "boolean")
      && (criatura.fraqueza === undefined || typeof criatura.fraqueza === "string")
      && (criatura.paranormal === undefined || typeof criatura.paranormal === "boolean")
      && (criatura.tamanho === undefined || [0.5, 1, 2, 3, 4].includes(criatura.tamanho))
      && (criatura.chefe === undefined || typeof criatura.chefe === "boolean")
      && (criatura.ia === undefined || iaValida(criatura.ia))
      && (criatura.fases === undefined || (criatura.chefe === true && fasesValidas(criatura.fases)))
      && (criatura.recompensas === undefined || (criatura.chefe === true && recompensasValidas(criatura.recompensas)))
      && inteiro(criatura.nivel, 1) && inteiro(criatura.vida, 0) && inteiro(criatura.armadura, 0)
      && grupoValido(criatura.atributos, atributos) && periciasValidas(criatura.pericias)
      && Array.isArray(criatura.habilidades) && criatura.habilidades.every(habilidadeValida);
  }

  // Mesma fórmula da ficha de jogador, ×3. Perícias ausentes usam o valor mínimo (2).
  function calcularVida(nivel, fisico, vigor = 2, sobrevivencia = 2) {
    const bonus = Math.floor(Number(nivel) / 10);
    return 3 * ((3 + bonus) * Number(fisico) + (2 + bonus) * (Number(vigor) + Number(sobrevivencia)));
  }

  // A armadura cadastrada é a base; cada nível acima do 1 acrescenta +1.
  function calcularArmadura(base, nivel) {
    return Number(base) + Math.max(0, Number(nivel) - 1);
  }

  function imagemValida(imagem) {
    if (imagem === undefined || imagem === "") return true;
    if (typeof imagem !== "string") return false;
    if (/^imagens\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:png|jpe?g|webp|gif)$/i.test(imagem)) return true;
    try {
      const url = new URL(imagem);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch (erro) {
      if (erro instanceof TypeError) return false;
      throw erro;
    }
  }

  function normalizarLegado(lista) {
    if (!Array.isArray(lista)) return lista;
    return lista.map((criatura) => {
      if (!criatura || typeof criatura !== "object" || !("sistema" in criatura)) return criatura;
      const { sistema, ...restante } = criatura;
      return restante;
    });
  }

  function novoId(nome, existentes, anterior = null) {
    const slug = anterior || nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (!slug) throw new Error("O nome precisa conter letras ou números para gerar o ID.");
    let id = slug;
    let numero = 2;
    while (existentes.some((item) => item.id === id && item.id !== anterior)) id = `${slug}-${numero++}`;
    return id;
  }

  function validar(lista) {
    if (!Array.isArray(lista)) throw new Error("O bestiário não contém uma lista válida.");
    const ids = new Set();
    for (const criatura of lista) {
      if (!criatura || typeof criatura.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(criatura.id)
          || ids.has(criatura.id)
          || !imagemValida(criatura.imagem)
          || !criaturaValida(criatura)) {
        const nome = criatura && (criatura.nome || criatura.id);
        throw new Error(`O bestiário contém uma criatura inválida ou um identificador duplicado${nome ? ` (${nome})` : ""}.`);
      }
      ids.add(criatura.id);
    }
    return lista;
  }

  function decodificar(conteudo) {
    const binario = atob(conteudo.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binario, (caractere) => caractere.charCodeAt(0));
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  }

  function codificar(bytes) {
    let binario = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binario);
  }

  async function shaGit(bytes) {
    const cabecalho = new TextEncoder().encode(`blob ${bytes.length}\0`);
    const dados = new Uint8Array(cabecalho.length + bytes.length);
    dados.set(cabecalho);
    dados.set(bytes, cabecalho.length);
    if (!globalThis.crypto?.subtle) {
      if (typeof globalThis.sha1 !== "function") throw new Error("A verificação do bestiário está indisponível. Recarregue a página.");
      return globalThis.sha1(dados);
    }
    const hash = await crypto.subtle.digest("SHA-1", dados);
    return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function criar({ buscar = fetch, token = () => "" } = {}) {
    function opcoes() {
      const credencial = token();
      return {
        cache: "no-store",
        redirect: "error",
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          ...(credencial ? { Authorization: `Bearer ${credencial}` } : {})
        }
      };
    }

    async function carregar() {
      const resposta = await buscar(`${endereco}?ref=master`, opcoes());
      if (resposta.status === 404) {
        throw new Error("O bestiário não foi encontrado no GitHub. Publique os arquivos do site e tente novamente.");
      }
      if (!resposta.ok) throw new Error(`O GitHub respondeu HTTP ${resposta.status}.`);
      const arquivo = await resposta.json();
      if (arquivo.type !== "file" || !/^[a-f0-9]{40}$/i.test(arquivo.sha)
          || arquivo.encoding !== "base64" || typeof arquivo.content !== "string") {
        throw new Error("O GitHub retornou um arquivo de bestiário inválido.");
      }
      const binario = atob(arquivo.content.replace(/\s/g, ""));
      const bytes = Uint8Array.from(binario, (letra) => letra.charCodeAt(0));
      if (await shaGit(bytes) !== arquivo.sha) throw new Error("O conteúdo do bestiário não corresponde à versão informada pelo GitHub.");
      const criaturas = validar(normalizarLegado(decodificar(arquivo.content)));
      return { criaturas, sha: arquivo.sha };
    }

    async function salvar(criaturas, sha) {
      const normalizadas = validar(normalizarLegado(criaturas));
      if (!token()) throw new Error("Informe um token do GitHub com permissão de escrita.");
      if (!/^[a-f0-9]{40}$/i.test(sha || "")) throw new Error("A versão do bestiário é inválida. Atualize antes de salvar.");
      const bytes = new TextEncoder().encode(`${JSON.stringify(normalizadas, null, 2)}\n`);
      const esperado = await shaGit(bytes);
      const configuracao = opcoes();
      const resposta = await buscar(endereco, {
        ...configuracao,
        method: "PUT",
        headers: { ...configuracao.headers, "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Atualizar bestiário", branch: "master", content: codificar(bytes), ...(sha ? { sha } : {}) })
      });
      if (resposta.status === 409 || resposta.status === 422) {
        throw new Error("O bestiário mudou no GitHub ou não pôde ser atualizado. Copie suas alterações e atualize antes de tentar novamente.");
      }
      if (!resposta.ok) throw new Error(`O GitHub respondeu HTTP ${resposta.status}. Confira o token e a conexão.`);
      const resultado = await resposta.json();
      if (resultado.content?.sha !== esperado) throw new Error("O GitHub não confirmou o conteúdo publicado. Atualize antes de tentar novamente.");
      return esperado;
    }

    // Envia a imagem para o repositório, substituindo o arquivo se o caminho já existir.
    async function salvarImagem(caminho, base64) {
      if (!token()) throw new Error("Informe um token do GitHub com permissão de escrita.");
      if (!imagemValida(caminho) || !caminho.startsWith("imagens/") || !/^[a-z0-9+/=]+$/i.test(base64 || "")) {
        throw new Error("A imagem da criatura é inválida.");
      }
      const alvo = `${enderecoImagens}${caminho}`;
      const configuracao = opcoes();
      const atual = await buscar(`${alvo}?ref=master`, configuracao);
      if (!atual.ok && atual.status !== 404) throw new Error(`O GitHub respondeu HTTP ${atual.status}.`);
      const sha = atual.ok ? (await atual.json()).sha : undefined;
      const resposta = await buscar(alvo, {
        ...configuracao,
        method: "PUT",
        headers: { ...configuracao.headers, "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Atualizar imagem do bestiário", branch: "master", content: base64, ...(sha ? { sha } : {}) })
      });
      if (!resposta.ok) throw new Error(`O GitHub respondeu HTTP ${resposta.status} ao enviar a imagem.`);
    }

    return { carregar, salvar, salvarImagem };
  }

  return { criar, validar, atributos, pericias, criaturaValida, faseValida, calcularVida, calcularArmadura, imagemValida, normalizarLegado, novoId };
})();

if (typeof module !== "undefined" && module.exports) module.exports = bestiarioRepositorio;

if (typeof document !== "undefined" && document.querySelector("#lista-criaturas")) {
  const chaveToken = "fichas-github-token-sessao";
  const $ = (seletor) => document.querySelector(seletor);
  const campoToken = $("#token-bestiario");
  const statusToken = $("#status-token");
  const status = $("#status-bestiario");
  const lista = $("#lista-criaturas");
  const busca = $("#busca-criatura");
  const atualizar = $("#atualizar-bestiario");
  let criaturas = [];
  let carregado = false;
  const repositorio = bestiarioRepositorio.criar({ token: () => localStorage.getItem(chaveToken) || "" });

  function renderizar() {
    const termo = busca.value.trim().toLocaleLowerCase("pt-BR");
    const filtradas = criaturas.filter((criatura) =>
      criatura.nome.toLocaleLowerCase("pt-BR").includes(termo));
    lista.replaceChildren();
    for (const criatura of filtradas) {
      const cartao = document.createElement("a");
      cartao.className = "cartao-criatura";
      cartao.href = `criatura.html?id=${encodeURIComponent(criatura.id)}`;
      const nome = document.createElement("strong");
      nome.textContent = criatura.nome;
      const nivel = document.createElement("span");
      nivel.textContent = `Nível ${criatura.nivel} · PV ${criatura.vida} · Armadura ${criatura.armadura}`;
      const descricao = document.createElement("span");
      descricao.textContent = criatura.descricao;
      if (criatura.imagem) cartao.append(criarImagem(criatura));
      cartao.append(nome, nivel, descricao);
      lista.append(cartao);
    }
    if (carregado) status.textContent = `${filtradas.length} de ${criaturas.length} criatura(s).`;
  }

  function criarImagem(criatura) {
    const area = document.createElement("span");
    area.className = "imagem-criatura";
    const imagem = document.createElement("img");
    imagem.alt = "";
    imagem.loading = "lazy";
    imagem.addEventListener("error", () => {
      area.textContent = "Imagem indisponível";
      area.classList.add("imagem-indisponivel");
    });
    imagem.src = criatura.imagem;
    area.append(imagem);
    return area;
  }

  async function carregar() {
    atualizar.disabled = true;
    status.textContent = "Carregando bestiário...";
    try {
      criaturas = (await repositorio.carregar()).criaturas;
      carregado = true;
      renderizar();
    } catch (erro) {
      status.textContent = `Não foi possível carregar o bestiário: ${erro.message}`;
    } finally {
      atualizar.disabled = false;
    }
  }

  $("#usar-token").addEventListener("click", () => {
    try {
      const credencial = campoToken.value.trim();
      if (!credencial) throw new Error("Informe um token do GitHub.");
      localStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      statusToken.textContent = "Token guardado nesta sessão.";
    } catch (erro) {
      statusToken.textContent = `Não foi possível guardar o token: ${erro.message}`;
    }
  });
  busca.addEventListener("input", renderizar);
  atualizar.addEventListener("click", carregar);
  carregar();
}
