const bestiarioRepositorio = (() => {
  const endereco = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/bestiario/criaturas.json";
  const campos = ["nome", "tipo", "nivel", "descricao", "estatisticas", "habilidades"];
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
          || campos.some((campo) => typeof criatura[campo] !== "string" || !criatura[campo].trim())) {
        throw new Error("O bestiário contém uma criatura inválida ou um identificador duplicado.");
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

    return { carregar, salvar };
  }

  return { criar, validar, campos, imagemValida, normalizarLegado, novoId };
})();

if (typeof module !== "undefined" && module.exports) module.exports = bestiarioRepositorio;

if (typeof document !== "undefined") {
  const chaveToken = "fichas-github-token-sessao";
  const $ = (seletor) => document.querySelector(seletor);
  const campoToken = $("#token-bestiario");
  const statusToken = $("#status-token");
  const status = $("#status-bestiario");
  const statusCriatura = $("#status-criatura");
  const lista = $("#lista-criaturas");
  const busca = $("#busca-criatura");
  const atualizar = $("#atualizar-bestiario");
  const criar = $("#criar-criatura");
  const dialogo = $("#dialogo-criatura");
  const formulario = $("#form-criatura");
  const salvar = $("#salvar-criatura");
  const remover = $("#remover-criatura");
  const fechar = $("#fechar-criatura");
  let criaturas = [];
  let sha = null;
  let carregado = false;
  let ocupado = false;
  let idAtual = null;
  let criaturasDialogo = [];
  let shaDialogo = null;
  const repositorio = bestiarioRepositorio.criar({ token: () => sessionStorage.getItem(chaveToken) || "" });

  function renderizar() {
    const termo = busca.value.trim().toLocaleLowerCase("pt-BR");
    const filtradas = criaturas.filter((criatura) =>
      `${criatura.nome} ${criatura.tipo}`.toLocaleLowerCase("pt-BR").includes(termo));
    lista.replaceChildren();
    for (const criatura of filtradas) {
      const cartao = document.createElement("button");
      cartao.type = "button";
      cartao.className = "cartao-criatura";
      const categoria = document.createElement("span");
      categoria.className = "categoria-criatura";
      categoria.textContent = criatura.tipo;
      const nome = document.createElement("strong");
      nome.textContent = criatura.nome;
      const nivel = document.createElement("span");
      nivel.textContent = criatura.nivel;
      const descricao = document.createElement("span");
      descricao.textContent = criatura.descricao;
      if (criatura.imagem) cartao.append(criarImagem(criatura));
      cartao.append(categoria, nome, nivel, descricao);
      cartao.addEventListener("click", () => abrir(criatura));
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

  function abrir(criatura = null) {
    idAtual = criatura?.id || null;
    criaturasDialogo = criaturas;
    shaDialogo = sha;
    formulario.reset();
    for (const campo of bestiarioRepositorio.campos) {
      if (criatura) formulario.elements[campo].value = criatura[campo];
    }
    if (criatura) {
      formulario.elements.imagem.value = criatura.imagem || "";
    }
    const retrato = $("#retrato-criatura");
    retrato.replaceChildren();
    if (criatura?.imagem) retrato.append(criarImagem(criatura));
    $("#titulo-criatura").textContent = criatura ? criatura.nome : "Criar criatura";
    remover.hidden = !criatura;
    statusCriatura.textContent = "";
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
  }

  function bloquear(valor) {
    ocupado = valor;
    salvar.disabled = remover.disabled = fechar.disabled = valor;
    formulario.querySelectorAll("input, select, textarea").forEach((campo) => { campo.readOnly = valor; campo.disabled = valor; });
  }

  async function carregar() {
    atualizar.disabled = criar.disabled = true;
    status.textContent = "Carregando bestiário...";
    try {
      const dados = await repositorio.carregar();
      criaturas = dados.criaturas;
      sha = dados.sha;
      carregado = true;
      renderizar();
    } catch (erro) {
      status.textContent = `Não foi possível carregar o bestiário: ${erro.message}`;
    } finally {
      atualizar.disabled = false;
      criar.disabled = !carregado;
    }
  }

  async function publicar(novaLista) {
    bloquear(true);
    statusCriatura.textContent = "Publicando no GitHub...";
    try {
      const novoSha = await repositorio.salvar(novaLista, shaDialogo);
      criaturas = novaLista;
      sha = novoSha;
      renderizar();
      dialogo.close();
      status.textContent += " Alteração publicada no GitHub.";
    } catch (erro) {
      statusCriatura.textContent = `Não foi possível publicar: ${erro.message}`;
    } finally {
      bloquear(false);
    }
  }

  $("#usar-token").addEventListener("click", () => {
    try {
      const credencial = campoToken.value.trim();
      if (!credencial) throw new Error("Informe um token do GitHub.");
      sessionStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      statusToken.textContent = "Token guardado nesta sessão.";
    } catch (erro) {
      statusToken.textContent = `Não foi possível guardar o token: ${erro.message}`;
    }
  });
  criar.addEventListener("click", () => abrir());
  fechar.addEventListener("click", () => { if (!ocupado) dialogo.close(); });
  dialogo.addEventListener("cancel", (evento) => { if (ocupado) evento.preventDefault(); });
  busca.addEventListener("input", renderizar);
  atualizar.addEventListener("click", carregar);
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    if (ocupado) return;
    const dados = Object.fromEntries(bestiarioRepositorio.campos.map((campo) => [campo, formulario.elements[campo].value.trim()]));
    if (bestiarioRepositorio.campos.some((campo) => !dados[campo])) {
      statusCriatura.textContent = "Preencha todos os campos.";
      return;
    }
    const imagem = formulario.elements.imagem.value.trim();
    if (!bestiarioRepositorio.imagemValida(imagem)) {
      statusCriatura.textContent = "Informe um caminho de imagem do projeto ou uma URL HTTPS válida.";
      return;
    }
    let id;
    try {
      id = bestiarioRepositorio.novoId(dados.nome, criaturasDialogo, idAtual);
    } catch (erro) {
      statusCriatura.textContent = erro.message;
      return;
    }
    const anterior = criaturasDialogo.find((item) => item.id === idAtual);
    const criatura = { ...anterior, id, ...dados, ...(imagem ? { imagem } : {}) };
    if (!imagem) delete criatura.imagem;
    const novaLista = idAtual ? criaturasDialogo.map((item) => item.id === idAtual ? criatura : item) : [...criaturasDialogo, criatura];
    publicar(novaLista);
  });
  remover.addEventListener("click", () => {
    if (ocupado || !idAtual || !confirm("Remover esta criatura do bestiário público no GitHub?")) return;
    publicar(criaturasDialogo.filter((criatura) => criatura.id !== idAtual));
  });
  criar.disabled = true;
  carregar();
}
