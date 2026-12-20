const localizacoes = (() => {
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/imagens/cenarios?ref=master";

  async function listar(buscar = fetch) {
    const resposta = await buscar(api, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store"
    });
    if (resposta.status === 404) throw new Error("A pasta de cenários não foi encontrada no repositório. Publique a pasta e tente novamente.");
    if (!resposta.ok) throw new Error(`O GitHub respondeu HTTP ${resposta.status}.`);
    const entradas = await resposta.json();
    if (!Array.isArray(entradas) || entradas.length >= 1000) {
      throw new Error("A lista de cenários é inválida ou atingiu o limite de 1000 arquivos do GitHub.");
    }
    const nomes = [];
    for (const entrada of entradas) {
      if (entrada.type !== "file" || typeof entrada.name !== "string"
          || !/\.(?:png|jpe?g|webp|gif|avif)$/i.test(entrada.name)) continue;
      if (/[\\/\x00-\x1f\x7f]/.test(entrada.name) || nomes.includes(entrada.name)) {
        throw new Error("O GitHub retornou um nome de cenário inválido ou duplicado.");
      }
      nomes.push(entrada.name);
    }
    return nomes.sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" }));
  }

  function nomeLegivel(nome) {
    return nome.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  }

  function proximoIndice(indice, passo, total) {
    if (!Number.isInteger(total) || total < 1) throw new Error("Não há cenários para percorrer.");
    return ((indice + passo) % total + total) % total;
  }

  function validarArquivo(arquivo) {
    const tipos = {
      "image/png": /\.png$/i, "image/jpeg": /\.jpe?g$/i, "image/webp": /\.webp$/i,
      "image/gif": /\.gif$/i, "image/avif": /\.avif$/i
    };
    if (!arquivo || !tipos[arquivo.type]?.test(arquivo.name) || !arquivo.size || arquivo.size > 3 * 1024 * 1024) {
      throw new Error("Escolha uma imagem PNG, JPEG, WebP, GIF ou AVIF de até 3 MB.");
    }
    if (arquivo.name.length > 180 || /[\\/\x00-\x1f\x7f]/.test(arquivo.name)) {
      throw new Error("O nome do arquivo de cenário é inválido ou muito longo.");
    }
  }

  async function publicar(arquivo, credencial, buscar = fetch) {
    validarArquivo(arquivo);
    if (!credencial) throw new Error("Informe um token do GitHub com permissão de escrita.");
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const cabecalho = new TextEncoder().encode(`blob ${bytes.length}\0`);
    const blob = new Uint8Array(cabecalho.length + bytes.length);
    blob.set(cabecalho);
    blob.set(bytes, cabecalho.length);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-1", blob));
    const sha = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    let binario = "";
    for (let inicio = 0; inicio < bytes.length; inicio += 0x8000) {
      binario += String.fromCharCode(...bytes.subarray(inicio, inicio + 0x8000));
    }
    const resposta = await buscar(`${api.split("?")[0]}/${encodeURIComponent(arquivo.name)}`, {
      method: "PUT",
      cache: "no-store",
      redirect: "error",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${credencial}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: `Adicionar cenário ${arquivo.name}`, content: btoa(binario), branch: "master" })
    });
    if (resposta.status === 409 || resposta.status === 422) {
      throw new Error("O cenário não pôde ser criado. Verifique se já existe um arquivo com esse nome no GitHub.");
    }
    if (!resposta.ok) throw new Error(`O GitHub respondeu HTTP ${resposta.status}. Confira o token e a conexão.`);
    const resultado = await resposta.json();
    if (resultado.content?.sha !== sha) {
      throw new Error("O GitHub não confirmou o conteúdo publicado. Verifique a pasta antes de tentar novamente.");
    }
  }

  return { listar, nomeLegivel, proximoIndice, validarArquivo, publicar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = localizacoes;

if (typeof document !== "undefined" && document.querySelector("#imagem-cenario")) {
  const imagem = document.querySelector("#imagem-cenario");
  const aviso = document.querySelector("#aviso-localizacoes");
  const nome = document.querySelector("#nome-cenario");
  const contador = document.querySelector("#contador-cenario");
  const anterior = document.querySelector("#cenario-anterior");
  const proximo = document.querySelector("#proximo-cenario");
  const atualizar = document.querySelector("#atualizar-cenarios");
  const dialogo = document.querySelector("#dialogo-cenario");
  const formulario = document.querySelector("#form-cenario");
  const arquivo = document.querySelector("#arquivo-cenario");
  const campoToken = document.querySelector("#token-cenario");
  const publicar = document.querySelector("#publicar-cenario");
  const cancelar = document.querySelector("#cancelar-cenario");
  const statusPublicacao = document.querySelector("#status-publicacao");
  const chaveToken = "fichas-github-token-sessao";
  let cenarios = [];
  let indice = 0;

  function mostrarAviso(mensagem) {
    aviso.textContent = mensagem;
    aviso.hidden = !mensagem;
  }

  function mostrarCenario() {
    const arquivo = cenarios[indice];
    if (!arquivo) return;
    nome.textContent = localizacoes.nomeLegivel(arquivo) || arquivo;
    contador.textContent = `${indice + 1} / ${cenarios.length}`;
    anterior.disabled = proximo.disabled = cenarios.length < 2;
    mostrarAviso("");
    imagem.hidden = true;
    imagem.src = `imagens/cenarios/${encodeURIComponent(arquivo)}`;
  }

  imagem.addEventListener("load", () => { imagem.hidden = false; });
  imagem.addEventListener("error", () => {
    imagem.hidden = true;
    mostrarAviso(`Não foi possível carregar a imagem "${cenarios[indice]}". Confira se ela foi publicada e tente novamente.`);
  });

  async function carregar() {
    atualizar.disabled = true;
    mostrarAviso("Carregando cenários...");
    try {
      const atual = cenarios[indice];
      cenarios = await localizacoes.listar();
      if (!cenarios.length) {
        imagem.hidden = true;
        imagem.removeAttribute("src");
        nome.textContent = "Cenários";
        contador.textContent = "";
        anterior.disabled = proximo.disabled = true;
        mostrarAviso("Nenhum cenário encontrado. Adicione imagens à pasta rpg/imagens/cenarios e publique-as no GitHub.");
        return;
      }
      indice = Math.max(0, cenarios.indexOf(atual));
      mostrarCenario();
    } catch (erro) {
      mostrarAviso(`Não foi possível carregar os cenários: ${erro.message}`);
    } finally {
      atualizar.disabled = false;
    }
  }

  function avancar(passo) {
    if (cenarios.length < 2) return;
    indice = localizacoes.proximoIndice(indice, passo, cenarios.length);
    mostrarCenario();
  }

  anterior.addEventListener("click", () => avancar(-1));
  proximo.addEventListener("click", () => avancar(1));
  atualizar.addEventListener("click", carregar);
  document.querySelector("#adicionar-cenario").addEventListener("click", () => {
    statusPublicacao.textContent = "";
    formulario.reset();
    dialogo.showModal();
  });
  cancelar.addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("cancel", (evento) => { if (publicar.disabled) evento.preventDefault(); });
  dialogo.addEventListener("close", () => { campoToken.value = ""; });
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    publicar.disabled = cancelar.disabled = true;
    statusPublicacao.textContent = "Publicando cenário...";
    try {
      const imagemSelecionada = arquivo.files[0];
      localizacoes.validarArquivo(imagemSelecionada);
      const credencial = campoToken.value.trim() || localStorage.getItem(chaveToken) || "";
      if (!credencial) throw new Error("Informe um token do GitHub com permissão de escrita.");
      const url = URL.createObjectURL(imagemSelecionada);
      try {
        await new Promise((resolve, reject) => {
          const teste = new Image();
          teste.onload = resolve;
          teste.onerror = () => reject(new Error("O arquivo selecionado não é uma imagem válida."));
          teste.src = url;
        });
      } finally {
        URL.revokeObjectURL(url);
      }
      localStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      await localizacoes.publicar(imagemSelecionada, credencial);
      arquivo.value = "";
      await carregar();
      statusPublicacao.textContent = "Cenário publicado! A imagem pode demorar para aparecer enquanto o GitHub Pages atualiza.";
    } catch (erro) {
      statusPublicacao.textContent = `Não foi possível publicar o cenário: ${erro.message}`;
    } finally {
      publicar.disabled = cancelar.disabled = false;
    }
  });
  document.addEventListener("keydown", (evento) => {
    if (dialogo.open) return;
    if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    if (evento.key === "ArrowLeft" || evento.key === "ArrowRight") {
      if (cenarios.length < 2) return;
      evento.preventDefault();
      avancar(evento.key === "ArrowLeft" ? -1 : 1);
    }
  });
  carregar();
}
