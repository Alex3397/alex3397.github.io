function criarInterfaceSincronizacao({ acoes, chave, disponivel, salvar, validar, mostrarStatus }) {
  const chaveToken = "fichas-github-token-sessao";
  const conectar = document.createElement("button");
  conectar.type = "button";
  conectar.className = "botao-ficha";
  conectar.textContent = "Conectar GitHub";
  const sincronizar = document.createElement("button");
  sincronizar.type = "button";
  sincronizar.className = "botao-ficha";
  sincronizar.textContent = "Sincronizar agora";
  const desconectar = document.createElement("button");
  desconectar.type = "button";
  desconectar.className = "botao-ficha";
  desconectar.textContent = "Desconectar GitHub";
  const desativar = document.createElement("button");
  desativar.type = "button";
  desativar.className = "botao-ficha";
  desativar.textContent = "Desativar sincronização da ficha";
  acoes.append(conectar, sincronizar, desconectar, desativar);

  const dialogoToken = document.createElement("dialog");
  dialogoToken.className = "menu-ficha-dialog";
  dialogoToken.setAttribute("aria-labelledby", "titulo-conectar-github");
  dialogoToken.innerHTML = `<form class="menu-ficha-dialog-conteudo">
    <h2 id="titulo-conectar-github">Conectar ao GitHub</h2>
    <p>Use seu próprio token com permissão de leitura e escrita de conteúdo neste repositório. Ele pode alterar todo o repositório e fica apenas nesta sessão do navegador. As fichas e imagens publicadas serão públicas.</p>
    <label for="token-sincronizacao">Token do GitHub</label>
    <input id="token-sincronizacao" type="password" autocomplete="off" required>
    <div class="menu-ficha-dialog-acoes">
      <button type="button" class="cancelar-token menu-ficha-dialog-cancelar">Cancelar</button>
      <button type="submit" class="menu-ficha-dialog-confirmar">Conectar</button>
    </div>
  </form>`;
  const dialogoConflito = document.createElement("dialog");
  dialogoConflito.className = "menu-ficha-dialog dialogo-conflito-github";
  dialogoConflito.setAttribute("aria-labelledby", "titulo-conflito-github");
  dialogoConflito.innerHTML = `<div class="menu-ficha-dialog-conteudo">
    <h2 id="titulo-conflito-github">Conflito de sincronização</h2>
    <p>A ficha do repositório foi alterada ou removida desde a última versão conhecida. As versões disponíveis foram preservadas neste navegador.</p>
    <p class="resumo-conflito-local"></p>
    <p class="resumo-conflito-remoto"></p>
    <details><summary>Ver dados da versão local</summary><pre class="dados-conflito-local"></pre></details>
    <details><summary>Ver dados da versão remota</summary><pre class="dados-conflito-remoto"></pre></details>
    <p>As imagens incorporadas não são exibidas no texto, mas permanecem nas versões preservadas.</p>
    <p>Escolher a versão local substitui ou recria a ficha remota. Escolher a remota cria outra ficha neste navegador, ou mantém a remoção, sem apagar a cópia local anterior.</p>
    <div class="menu-ficha-dialog-acoes">
      <button type="button" class="menu-ficha-dialog-cancelar" data-escolha="cancelar">Decidir depois</button>
      <button type="button" class="menu-ficha-dialog-cancelar" data-escolha="remoto">Manter versão remota</button>
      <button type="button" class="menu-ficha-dialog-confirmar" data-escolha="local">Publicar versão local</button>
    </div>
  </div>`;
  document.body.append(dialogoToken, dialogoConflito);
  const entradaToken = dialogoToken.querySelector("input");
  let fila = Promise.resolve();
  let temporizador;
  const agendadas = new Set();

  function token() {
    try {
      return sessionStorage.getItem(chaveToken);
    } catch (erro) {
      mostrarStatus(`Não foi possível acessar a sessão do GitHub: ${erro.message}`, "erro");
      return null;
    }
  }

  function atualizarBotoes() {
    const conectado = Boolean(token());
    conectar.hidden = conectado;
    sincronizar.hidden = !conectado;
    desconectar.hidden = !conectado;
    desativar.hidden = !conectado;
  }

  function resumo(dados) {
    const nome = dados.identificacao.nome || "Sem nome";
    const nivel = dados.identificacao.nivel || "não informado";
    return `${nome}, nível ${nivel}`;
  }

  function escolher({ origem, local, remoto }) {
    dialogoConflito.querySelector(".resumo-conflito-local").textContent = `Neste navegador: ${resumo(local)}`;
    dialogoConflito.querySelector(".resumo-conflito-remoto").textContent = remoto
      ? `No GitHub (${origem.arquivo}): ${resumo(remoto)}` : `No GitHub (${origem.arquivo}): arquivo removido`;
    const texto = (dados) => JSON.stringify(dados, (_chave, valor) =>
      typeof valor === "string" && valor.startsWith("data:image/") ? "[imagem incorporada]" : valor, 2);
    dialogoConflito.querySelector(".dados-conflito-local").textContent = texto(local);
    dialogoConflito.querySelector(".dados-conflito-remoto").textContent = texto(remoto);
    return new Promise((resolve) => {
      function fechar(evento) {
        const escolha = evento.target.closest("[data-escolha]");
        if (!escolha) return;
        dialogoConflito.close(escolha.dataset.escolha);
      }
      function terminou() {
        dialogoConflito.removeEventListener("click", fechar);
        dialogoConflito.removeEventListener("close", terminou);
        resolve(dialogoConflito.returnValue || "cancelar");
      }
      dialogoConflito.returnValue = "";
      dialogoConflito.addEventListener("click", fechar);
      dialogoConflito.addEventListener("close", terminou);
      dialogoConflito.showModal();
    });
  }

  async function converterPng(dados) {
    if (/^data:image\/png;base64,/i.test(dados)) {
      const binario = atob(dados.slice(dados.indexOf(",") + 1).replace(/\s/g, ""));
      return Uint8Array.from(binario, (caractere) => caractere.charCodeAt(0));
    }
    const imagem = new Image();
    imagem.src = dados;
    await imagem.decode();
    const canvas = document.createElement("canvas");
    canvas.width = imagem.naturalWidth;
    canvas.height = imagem.naturalHeight;
    const contexto = canvas.getContext("2d");
    if (!contexto || !canvas.width || !canvas.height) throw new Error("Não foi possível converter o retrato em PNG.");
    contexto.drawImage(imagem, 0, 0);
    const arquivo = await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Não foi possível converter o retrato em PNG.")), "image/png");
    });
    return new Uint8Array(await arquivo.arrayBuffer());
  }

  const motor = sincronizacaoFichas.criar({
    armazenamento: armazenamentoFichas,
    token,
    locks: navigator.locks,
    validar,
    converterPng,
    escolher,
    confirmarNova: ({ origem }) => confirm(`Publicar ${origem.arquivo} no repositório público? A ficha e suas imagens ficarão públicas.`),
    avisar: (mensagem) => mostrarStatus(mensagem, "info")
  });

  function enfileirar(id, iniciar = false) {
    if (!iniciar && agendadas.has(id)) return fila;
    if (!iniciar) agendadas.add(id);
    fila = fila.then(async () => {
      if (!iniciar) agendadas.delete(id);
      if (!token()) return;
      try {
        const meta = await armazenamentoFichas.ler(`sincronizacao:${id}`);
        if (!iniciar && (!meta?.ativo || meta.bloqueado)) return;
        mostrarStatus("Sincronizando ficha com o GitHub...", "info");
        const resultado = await motor.executar(id, iniciar);
        if (resultado?.pendente) enfileirar(id);
      } catch (erro) {
        mostrarStatus(`Não foi possível sincronizar a ficha. Os dados locais foram preservados: ${erro.message}`, "erro");
      }
    });
    return fila;
  }

  async function pendentes() {
    if (!token()) return;
    try {
      const fichas = await armazenamentoFichas.listar();
      for (const ficha of fichas) {
        const meta = await armazenamentoFichas.ler(`sincronizacao:${ficha.id}`);
        if (meta?.ativo) enfileirar(ficha.id);
      }
    } catch (erro) {
      mostrarStatus(`Não foi possível consultar as fichas pendentes: ${erro.message}`, "erro");
    }
  }

  conectar.addEventListener("click", () => {
    if (!disponivel()) {
      mostrarStatus("Aguarde o carregamento da ficha antes de sincronizar.", "erro");
      return;
    }
    entradaToken.value = "";
    dialogoToken.showModal();
    entradaToken.focus();
  });
  dialogoToken.querySelector(".cancelar-token").addEventListener("click", () => dialogoToken.close());
  dialogoToken.addEventListener("close", () => { entradaToken.value = ""; });
  dialogoToken.querySelector("form").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const valor = entradaToken.value.trim();
    if (!valor) return;
    try {
      sessionStorage.setItem(chaveToken, valor);
      dialogoToken.close();
      atualizarBotoes();
      if (await salvar()) {
        await enfileirar(chave(), true);
        pendentes();
      }
    } catch (erro) {
      mostrarStatus(`Não foi possível iniciar a sincronização: ${erro.message}`, "erro");
    }
  });
  sincronizar.addEventListener("click", async () => {
    if (!disponivel()) {
      mostrarStatus("Aguarde o carregamento da ficha antes de sincronizar.", "erro");
      return;
    }
    if (await salvar()) {
      await enfileirar(chave(), true);
      pendentes();
    }
  });
  desconectar.addEventListener("click", () => {
    try {
      sessionStorage.removeItem(chaveToken);
      atualizarBotoes();
      mostrarStatus("GitHub desconectado. Uma requisição já iniciada pode terminar; as fichas permanecem neste navegador.", "info");
    } catch (erro) {
      mostrarStatus(`Não foi possível desconectar o GitHub: ${erro.message}`, "erro");
    }
  });
  desativar.addEventListener("click", async () => {
    if (!confirm("Desativar a sincronização desta ficha? Os dados locais e remotos serão preservados.")) return;
    try {
      await motor.desativar(chave());
      mostrarStatus("Sincronização desta ficha desativada. As versões local e remota foram preservadas.", "info");
    } catch (erro) {
      mostrarStatus(`Não foi possível desativar a sincronização: ${erro.message}`, "erro");
    }
  });
  window.addEventListener("online", pendentes);
  try {
    atualizarBotoes();
    if (token()) pendentes();
  } catch (erro) {
    conectar.disabled = true;
    sincronizar.hidden = desconectar.hidden = true;
    mostrarStatus(`Não foi possível acessar o armazenamento da sessão para sincronizar: ${erro.message}`, "erro");
  }

  return {
    agendar() {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        if (token()) enfileirar(chave());
      }, 3000);
    }
  };
}
