function compararDadosSincronizacao(local, remoto) {
  const ausente = Symbol("ausente");
  const diferencas = [];
  function comparar(a, b, caminho) {
    if (Object.is(a, b)) return;
    const objetoA = a !== null && typeof a === "object";
    const objetoB = b !== null && typeof b === "object";
    if (objetoA && objetoB && Array.isArray(a) === Array.isArray(b)) {
      const chaves = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const chave of chaves) {
        if (!Array.isArray(a) && chave === "preco") continue;
        const proximo = Array.isArray(a) ? `${caminho}[${chave}]`
          : /^[a-zA-Z_$][\w$]*$/.test(chave) ? `${caminho}.${chave}` : `${caminho}[${JSON.stringify(chave)}]`;
        comparar(Object.prototype.hasOwnProperty.call(a, chave) ? a[chave] : ausente,
          Object.prototype.hasOwnProperty.call(b, chave) ? b[chave] : ausente, proximo);
      }
      return;
    }
    const formatar = (valor) => valor === ausente ? "(campo ausente)" : JSON.stringify(valor, (chave, item) =>
      chave === "preco" ? undefined : typeof item === "string" && /^data:image\//i.test(item) ? "[imagem incorporada]" : item, 2);
    diferencas.push({ caminho, local: formatar(a), remoto: formatar(b) });
  }
  comparar(local, remoto, "$");
  return diferencas;
}

if (typeof module !== "undefined" && module.exports) module.exports = { compararDadosSincronizacao };

function criarInterfaceSincronizacao({ acoes, chave, disponivel, salvar, validar, mostrarStatus, substituirFicha }) {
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
    <p class="menu-ficha-dialog-descricao">Use seu próprio token com permissão de leitura e escrita de conteúdo neste repositório. Ele pode alterar todo o repositório e fica salvo neste dispositivo (localStorage) até ser trocado ou desconectado. As fichas e imagens publicadas serão públicas.</p>
    <label class="menu-ficha-select-label" for="token-sincronizacao">Token do GitHub</label>
    <input id="token-sincronizacao" class="entrada-token-github" type="password" autocomplete="off" spellcheck="false" placeholder="Cole o token aqui" required>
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
    <p class="motivo-conflito"></p>
    <p class="resumo-conflito-local"></p>
    <p class="resumo-conflito-remoto"></p>
    <details><summary>Ver dados da versão local</summary><pre class="dados-conflito-local"></pre></details>
    <details><summary>Ver dados da versão remota</summary><pre class="dados-conflito-remoto"></pre></details>
    <section class="diferencas-conflito" aria-labelledby="titulo-diferencas-conflito">
      <h3 id="titulo-diferencas-conflito">Diferenças entre as versões</h3>
      <p class="aviso-diferencas-conflito"></p>
      <ul class="lista-diferencas-conflito"></ul>
    </section>
    <p>As imagens incorporadas não são exibidas no texto, mas permanecem nas versões preservadas.</p>
    <p>Publicar substitui ou recria a ficha remota. Manter a versão remota cria outra ficha neste navegador, ou mantém a remoção. Importar substitui a ficha local e guarda um backup da versão anterior.</p>
    <div class="menu-ficha-dialog-acoes">
      <button type="button" class="menu-ficha-dialog-cancelar" data-escolha="cancelar">Decidir depois</button>
      <button type="button" class="menu-ficha-dialog-cancelar" data-escolha="remoto">Manter versão remota</button>
      <button type="button" class="menu-ficha-dialog-cancelar" data-escolha="importar">Importar dados do GitHub</button>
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
      return localStorage.getItem(chaveToken);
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

  function escolher({ origem, local, remoto, motivo }) {
    const motivos = {
      "sem-referencia": "Este navegador ainda não tem uma versão de referência para esta ficha, mas já existe um arquivo no GitHub. Compare as versões antes de decidir.",
      alterada: "O arquivo no GitHub mudou desde a última versão sincronizada. Compare as versões antes de decidir.",
      removida: "O arquivo no GitHub foi removido desde a última versão sincronizada."
    };
    dialogoConflito.querySelector(".motivo-conflito").textContent =
      `${motivos[motivo]} As versões disponíveis foram preservadas neste navegador.`;
    dialogoConflito.querySelector(".resumo-conflito-local").textContent = `Neste navegador: ${resumo(local)}`;
    dialogoConflito.querySelector(".resumo-conflito-remoto").textContent = remoto
      ? `No GitHub (${origem.arquivo}): ${resumo(remoto)}` : `No GitHub (${origem.arquivo}): arquivo removido`;
    dialogoConflito.querySelector('[data-escolha="importar"]').hidden = !remoto;
    const texto = (dados) => JSON.stringify(dados, (chave, valor) =>
      chave === "preco" ? undefined : typeof valor === "string" && /^data:image\//i.test(valor) ? "[imagem incorporada]" : valor, 2);
    dialogoConflito.querySelector(".dados-conflito-local").textContent = texto(local);
    dialogoConflito.querySelector(".dados-conflito-remoto").textContent = texto(remoto);
    const aviso = dialogoConflito.querySelector(".aviso-diferencas-conflito");
    const lista = dialogoConflito.querySelector(".lista-diferencas-conflito");
    lista.replaceChildren();
    if (!remoto) {
      aviso.textContent = "O arquivo remoto foi removido; não há dados remotos para comparar.";
    } else {
      const diferencas = compararDadosSincronizacao(local, remoto);
      aviso.textContent = diferencas.length
        ? "Diferenças nos dados armazenados; elas não indicam necessariamente o que mudou no GitHub. Uma imagem incorporada e um caminho podem representar a mesma imagem."
        : "Nenhuma diferença encontrada nos dados; a versão remota do arquivo mudou.";
      for (const diferenca of diferencas) {
        const item = document.createElement("li");
        const campo = document.createElement("strong");
        const valorLocal = document.createElement("div");
        const valorRemoto = document.createElement("div");
        const fundoVazio = diferenca.caminho === "$.fundo"
          && [diferenca.local, diferenca.remoto].every((valor) => valor === "null" || valor === "(campo ausente)");
        campo.textContent = diferenca.caminho === "$.fundo" ? "Fundo personalizado ($.fundo)" : diferenca.caminho;
        valorLocal.textContent = `Neste navegador: ${diferenca.local}`;
        valorRemoto.textContent = `No GitHub: ${diferenca.remoto}`;
        item.append(campo, valorLocal, valorRemoto);
        if (fundoVazio) {
          const observacao = document.createElement("div");
          observacao.textContent = "Nas duas versões, não há fundo personalizado.";
          item.append(observacao);
        }
        if (diferenca.local === diferenca.remoto) {
          const observacao = document.createElement("div");
          observacao.textContent = "Os conteúdos são diferentes, mas estão ocultos.";
          item.append(observacao);
        }
        lista.append(item);
      }
    }
    return new Promise((resolve) => {
      function fechar(evento) {
        const escolha = evento.target.closest("[data-escolha]");
        if (!escolha) return;
        if (escolha.dataset.escolha === "importar"
            && !confirm("Substituir a ficha local pelos dados do GitHub? A versão local anterior será guardada nos backups.")) return;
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
    substituir: (id, operacao) => id === chave() ? substituirFicha(operacao) : operacao(),
    confirmarNova: ({ origem }) => confirm(`Publicar ${origem.arquivo} no repositório público? A ficha, suas imagens e itens ficarão públicos. Itens com o mesmo nome no catálogo compartilhado serão substituídos.`),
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
    if (typeof simbolosPopups !== "undefined") simbolosPopups.sortear(dialogoToken);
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
      localStorage.setItem(chaveToken, valor);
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
      localStorage.removeItem(chaveToken);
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
