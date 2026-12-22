const importacaoGithub = (() => {
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg";
  const pastas = [["Personagens", "personagens", ""], ["NPCs", "npcs", "npc:"]];
  const chaveToken = "fichas-github-token-sessao";
  const chaveSessao = "importacao-github-sessao";
  const arquivoValido = (nome) => /^ficha-[a-z0-9-]+\.json$/i.test(nome);

  async function fingerprint(dados) {
    const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(dados)));
    return Array.from(new Uint8Array(resumo), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function criar({ armazenamento, token, buscar = fetch, locks = typeof navigator !== "undefined" ? navigator.locks : null,
    marcador = typeof marcadorGithub !== "undefined" ? marcadorGithub : require("./marcador-github.js"), aoProgredir = () => {} }) {
    async function requisicao(url, permitirAusente = false) {
      const resposta = await buscar(url, {
        cache: "no-store",
        redirect: "error",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token()}`,
          "X-GitHub-Api-Version": "2022-11-28"
        }
      });
      if (resposta.status === 404 && permitirAusente) return null;
      if (!resposta.ok) {
        const erro = new Error(resposta.status === 401 || resposta.status === 403
          ? "O GitHub recusou o token. Confira o token e a permissão de leitura do repositório."
          : `O GitHub respondeu HTTP ${resposta.status}.`);
        erro.status = resposta.status;
        throw erro;
      }
      return resposta.json();
    }

    async function baixarFicha(info) {
      const blob = await requisicao(`https://api.github.com/repos/Alex3397/alex3397.github.io/git/blobs/${info.sha}`);
      if (blob.encoding !== "base64" || typeof blob.content !== "string") throw new Error("conteúdo ilegível");
      const bytes = Uint8Array.from(atob(blob.content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
      const dados = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      if (!dados || typeof dados !== "object" || dados.schemaVersion !== 1
          || !dados.identificacao || typeof dados.identificacao !== "object") throw new Error("formato inesperado");
      return dados;
    }

    async function fichasLocais() {
      const entradas = await armazenamento.listar();
      return Promise.all(entradas.map(async ({ id }) => ({
        id, dados: await armazenamento.ler(id), meta: await armazenamento.ler(`sincronizacao:${id}`)
      })));
    }

    async function importarArquivo(pasta, tipo, info, locais, resumo, obrigatorio) {
      const remoto = await baixarFicha(info);
      const origem = { pasta, arquivo: info.name };
      const novo = { ...remoto, origemRepositorio: origem };
      const idPadrao = `remoto:${tipo}${info.name}`;
      const metaBase = { ativo: false, origem, sha: info.sha, fingerprint: await fingerprint(novo), confirmada: true };
      const alvos = locais.filter((local) => local.id === idPadrao || (local.dados && (
        (local.meta?.origem?.pasta === pasta && local.meta.origem.arquivo === info.name)
        || (local.dados.origemRepositorio?.pasta === pasta && local.dados.origemRepositorio.arquivo === info.name))));
      if (!alvos.length) {
        await armazenamento.salvar(idPadrao, novo, true);
        await armazenamento.salvar(`sincronizacao:${idPadrao}`, metaBase);
        resumo.novas += 1;
        return;
      }
      for (const alvo of alvos) {
        if (!alvo.dados) continue;
        const hashLocal = await fingerprint(alvo.dados);
        if (hashLocal === metaBase.fingerprint) {
          resumo.iguais += 1;
          continue;
        }
        const intacta = alvo.meta?.fingerprint && alvo.meta.fingerprint === hashLocal;
        if (!obrigatorio && !intacta) {
          resumo.mantidas.push(remoto.identificacao.nome || info.name);
          continue;
        }
        await armazenamento.substituirVersaoRemota(alvo.id, alvo.dados, novo,
          alvo.meta ? { ...alvo.meta, sha: info.sha, fingerprint: metaBase.fingerprint, bloqueado: false } : metaBase,
          { apagarBackups: true });
        resumo.atualizadas += 1;
      }
    }

    async function importarTudo() {
      const executar = async () => {
        const resumo = { novas: 0, atualizadas: 0, iguais: 0, mantidas: [], erros: [] };
        const obrigatorio = await marcador.consultar({ buscar, token });
        if (!obrigatorio) return { ...resumo, total: 0, desativada: true };
        const listas = [];
        for (const [pasta, caminho, tipo] of pastas) {
          const lista = await requisicao(`${api}/${caminho}?ref=master`, true);
          if (lista && !Array.isArray(lista)) throw new Error("O repositório retornou uma lista inválida.");
          listas.push(...(lista || []).filter((arquivo) => arquivo.type === "file" && arquivoValido(arquivo.name)
            && /^[a-f0-9]{40}$/i.test(arquivo.sha)).map((arquivo) => [pasta, tipo, arquivo]));
        }
        const locais = await fichasLocais();
        let feitas = 0;
        for (const [pasta, tipo, arquivo] of listas) {
          aoProgredir(feitas, listas.length);
          try {
            await importarArquivo(pasta, tipo, arquivo, locais, resumo, obrigatorio);
          } catch (erro) {
            resumo.erros.push(`${arquivo.name}: ${erro.message}`);
          }
          feitas += 1;
        }
        aoProgredir(feitas, listas.length);
        return { ...resumo, total: listas.length };
      };
      return locks?.request ? locks.request("sincronizacao-fichas-github", executar) : executar();
    }

    return { importarTudo };
  }

  function resumirTexto(resumo) {
    const partes = [`${resumo.total} ficha(s) no GitHub`, `${resumo.novas} nova(s)`, `${resumo.atualizadas} atualizada(s)`];
    let texto = `${partes.join(" · ")}.`;
    if (resumo.mantidas.length) {
      texto += ` Mantidas por terem alterações locais (decida na sincronização da ficha): ${resumo.mantidas.join(", ")}.`;
    }
    if (resumo.erros.length) texto += ` Falhas: ${resumo.erros.join("; ")}.`;
    return texto;
  }

  async function iniciarInterface() {
    let sessao;
    try { sessao = sessionStorage; } catch (erro) { return; }
    if (sessao.getItem(chaveSessao) || !navigator.onLine) return;

    const lerToken = () => { try { return localStorage.getItem(chaveToken); } catch (erro) { return null; } };
    try {
      let habilitada;
      try {
        habilitada = await marcadorGithub.consultar({ token: lerToken });
      } catch (erro) {
        if (erro.status !== 401 || !lerToken()) throw erro;
        habilitada = await marcadorGithub.consultar();
      }
      if (!habilitada) return;
    } catch (erro) {
      const aviso = document.createElement("p");
      aviso.className = "menu-ficha-dialog-status";
      aviso.setAttribute("role", "alert");
      aviso.textContent = `Importação automática não iniciada: ${erro.message} Recarregue a página para tentar novamente.`;
      (document.querySelector(".menu-ficha-cabecalho") || document.body).append(aviso);
      return;
    }

    const dialogo = document.createElement("dialog");
    dialogo.className = "menu-ficha-dialog dialogo-importacao-github";
    dialogo.setAttribute("aria-labelledby", "titulo-importacao-github");
    dialogo.innerHTML = `<form class="menu-ficha-dialog-conteudo">
      <p class="menu-ficha-etiqueta">GitHub</p>
      <h2 id="titulo-importacao-github">Importação de dados do GitHub</h2>
      <p class="menu-ficha-dialog-descricao descricao-importacao"></p>
      <div class="campo-token-github">
        <label class="menu-ficha-select-label" for="token-importacao-github">Token do GitHub</label>
        <input id="token-importacao-github" class="entrada-token-github" type="password" autocomplete="off" spellcheck="false" placeholder="Cole o token aqui">
      </div>
      <progress class="progresso-importacao-github" hidden></progress>
      <p class="menu-ficha-dialog-status" role="status" aria-live="polite" tabindex="0"></p>
      <div class="menu-ficha-dialog-acoes">
        <button type="button" class="menu-ficha-dialog-cancelar" hidden>Fechar</button>
        <button type="submit" class="menu-ficha-dialog-confirmar">Importar</button>
      </div>
    </form>`;
    document.body.append(dialogo);
    const formulario = dialogo.querySelector("form");
    const descricao = dialogo.querySelector(".descricao-importacao");
    const campo = dialogo.querySelector(".campo-token-github");
    const entrada = dialogo.querySelector("input");
    const progresso = dialogo.querySelector("progress");
    const status = dialogo.querySelector(".menu-ficha-dialog-status");
    const cancelar = dialogo.querySelector(".menu-ficha-dialog-cancelar");
    const confirmar = dialogo.querySelector(".menu-ficha-dialog-confirmar");
    let importando = false;

    const motor = criar({
      armazenamento: armazenamentoFichas,
      token: lerToken,
      aoProgredir: (feitas, total) => {
        progresso.max = Math.max(total, 1);
        progresso.value = feitas;
        status.textContent = total ? `Importando fichas: ${feitas} de ${total}...` : "Consultando o repositório...";
      }
    });

    function pedirToken(mensagem = "") {
      campo.hidden = false;
      confirmar.hidden = false;
      confirmar.disabled = false;
      cancelar.hidden = true;
      descricao.textContent = "Para baixar todos os personagens e NPCs do GitHub ao abrir o aplicativo, informe seu token com permissão de leitura neste repositório. Ele fica salvo somente neste dispositivo.";
      status.textContent = mensagem;
      entrada.value = "";
      if (!dialogo.open) {
        if (typeof simbolosPopups !== "undefined") simbolosPopups.sortear(dialogo);
        dialogo.showModal();
      }
      entrada.focus();
    }

    async function executar() {
      importando = true;
      campo.hidden = true;
      confirmar.hidden = true;
      cancelar.hidden = true;
      progresso.hidden = false;
      progresso.removeAttribute("value");
      descricao.textContent = "Baixando os dados dos personagens do GitHub. Não feche o aplicativo até terminar.";
      status.textContent = "Consultando o repositório...";
      if (!dialogo.open) {
        if (typeof simbolosPopups !== "undefined") simbolosPopups.sortear(dialogo);
        dialogo.showModal();
      }
      try {
        const resumo = await motor.importarTudo();
        if (resumo.desativada) {
          descricao.textContent = "A importação automática foi desativada no GitHub.";
          status.textContent = "Nenhuma ficha foi importada.";
          cancelar.hidden = false;
          progresso.hidden = true;
          importando = false;
          return;
        }
        sessao.setItem(chaveSessao, "1");
        descricao.textContent = "Importação concluída.";
        status.textContent = resumirTexto(resumo);
        cancelar.hidden = false;
      } catch (erro) {
        if (erro.status === 401 || erro.status === 403) {
          try { localStorage.removeItem(chaveToken); } catch (falha) { /* o token inválido será substituído */ }
          progresso.hidden = true;
          importando = false;
          pedirToken(erro.message);
          return;
        }
        descricao.textContent = "Não foi possível concluir a importação.";
        status.textContent = `${erro.message} Os dados locais foram preservados.`;
        cancelar.hidden = false;
      }
      progresso.hidden = true;
      importando = false;
    }

    cancelar.addEventListener("click", () => {
      if (importando) return;
      dialogo.close();
    });
    // Enquanto o token não for informado e a importação não terminar, a janela não pode ser dispensada.
    dialogo.addEventListener("cancel", (evento) => {
      if (importando || cancelar.hidden) evento.preventDefault();
    });
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const valor = entrada.value.trim();
      if (importando || !valor) {
        if (!valor) status.textContent = "Informe o token do GitHub para importar.";
        return;
      }
      try {
        localStorage.setItem(chaveToken, valor);
      } catch (erro) {
        status.textContent = `Não foi possível guardar o token neste dispositivo: ${erro.message}`;
        return;
      }
      entrada.value = "";
      executar();
    });

    if (lerToken()) executar();
    else pedirToken();
  }

  return { criar, resumirTexto, iniciarInterface };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = importacaoGithub;
} else {
  document.addEventListener("DOMContentLoaded", () => importacaoGithub.iniciarInterface());
}
