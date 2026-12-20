(() => {
  const elemento = (id) => document.getElementById(id);
  const chaveToken = "fichas-github-token-sessao";
  const repositorio = cenaCombate.criarRepositorio({ token: () => localStorage.getItem(chaveToken) || "" });
  const status = elemento("status-cena");
  const statusToken = elemento("status-token-cena");
  const id = new URL(location.href).searchParams.get("id");
  const form = elemento("form-cena");
  const acoes = ["atualizar-cena", "avancar-cena", "pausar-cena", "encerrar-cena"].map(elemento);
  let atual = null;
  let ocupada = false;
  let atualizacaoAutomatica = false;
  let temporizador;
  let tentativaId = null;

  function mostrar(mensagem) { status.textContent = mensagem; }

  function estadoBotoes() {
    elemento("atualizar-cena").disabled = ocupada;
    elemento("avancar-cena").disabled = ocupada || !atual || atual.cena.estado !== "ativa";
    elemento("pausar-cena").disabled = ocupada || !atual || atual.cena.estado === "encerrada";
    elemento("encerrar-cena").disabled = ocupada || !atual || atual.cena.estado === "encerrada";
    form.querySelector("button").disabled = ocupada;
  }

  function desenhar() {
    const cena = atual.cena;
    elemento("titulo-cena").textContent = cena.nome;
    elemento("estado-cena").textContent = `Cena ${cena.estado} · Rodada ${cena.rodada}`;
    elemento("turno-cena").textContent = `Turno de: ${cena.participantes[cena.turno]}`;
    const lista = elemento("ordem-cena");
    lista.replaceChildren(...cena.participantes.map((nome, indice) => {
      const item = document.createElement("li");
      item.textContent = nome;
      if (indice === cena.turno) item.setAttribute("aria-current", "true");
      return item;
    }));
    elemento("pausar-cena").textContent = cena.estado === "pausada" ? "Retomar cena" : "Pausar cena";
    estadoBotoes();
  }

  function agendar() {
    clearTimeout(temporizador);
    if (id && atualizacaoAutomatica && !document.hidden && atual?.cena.estado !== "encerrada") {
      temporizador = setTimeout(() => atualizar(), 60000);
    }
  }

  async function executar(operacao) {
    if (ocupada) return false;
    ocupada = true;
    clearTimeout(temporizador);
    estadoBotoes();
    try {
      await operacao();
      return true;
    } catch (erro) {
      mostrar(erro.message);
      return false;
    } finally {
      ocupada = false;
      estadoBotoes();
    }
  }

  async function atualizar() {
    const sucesso = await executar(async () => {
      atual = await repositorio.carregar(id);
      desenhar();
      mostrar("Cena atualizada.");
    });
    atualizacaoAutomatica = sucesso;
    if (sucesso) agendar();
    else mostrar(`${status.textContent} A atualização automática foi pausada; use Atualizar agora para tentar novamente.`);
  }

  async function alterar(transformar) {
    const sucesso = await executar(async () => {
      const proxima = transformar(atual.cena);
      const sha = await repositorio.salvar(id, proxima, atual.sha);
      atual = { cena: proxima, sha };
      desenhar();
      mostrar("Alteração publicada.");
    });
    if (sucesso) agendar();
    else {
      atualizacaoAutomatica = false;
      mostrar(`${status.textContent} A atualização automática foi pausada; use Atualizar agora para conferir o estado publicado.`);
    }
  }

  elemento("conectar-cena").addEventListener("click", () => {
    const campo = elemento("token-cena");
    const valor = campo.value.trim();
    if (!valor) {
      statusToken.textContent = "Informe um token.";
      return;
    }
    try {
      localStorage.setItem(chaveToken, valor);
      campo.value = "";
      statusToken.textContent = "Token salvo neste navegador.";
    } catch (erro) {
      statusToken.textContent = `Não foi possível salvar o token: ${erro.message}`;
    }
  });
  elemento("desconectar-cena").addEventListener("click", () => {
    try {
      localStorage.removeItem(chaveToken);
      elemento("token-cena").value = "";
      statusToken.textContent = "Token removido deste navegador, inclusive para a sincronização de fichas.";
    } catch (erro) {
      statusToken.textContent = `Não foi possível remover o token: ${erro.message}`;
    }
  });

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const sucesso = await executar(async () => {
      const cena = cenaCombate.validar({
        versao: 1,
        nome: elemento("nome-cena").value.trim(),
        participantes: elemento("participantes-cena").value.split(/\r?\n/).map((nome) => nome.trim()).filter(Boolean),
        rodada: 1, turno: 0, estado: "ativa"
      });
      if (!localStorage.getItem(chaveToken)) throw new Error("Conecte um token do GitHub com permissão de escrita antes de publicar.");
      if (!tentativaId) tentativaId = crypto.randomUUID().replace(/-/g, "");
      const link = new URL("cena-combate.html", location.href);
      link.searchParams.set("id", tentativaId);
      elemento("link-tentativa").href = link.href;
      elemento("link-tentativa").hidden = false;
      await repositorio.salvar(tentativaId, cena);
      location.href = link.href;
    });
    if (!sucesso && tentativaId) {
      mostrar(`${status.textContent} Se a publicação tiver sido concluída apesar do erro, abra o link abaixo para conferir antes de tentar novamente.`);
    }
  });

  acoes[0].addEventListener("click", atualizar);
  acoes[1].addEventListener("click", () => alterar(cenaCombate.avancar));
  acoes[2].addEventListener("click", () => alterar((cena) => ({ ...cena, estado: cena.estado === "ativa" ? "pausada" : "ativa" })));
  acoes[3].addEventListener("click", () => {
    if (confirm("Encerrar esta cena? Ela não poderá ser retomada.")) alterar((cena) => ({ ...cena, estado: "encerrada" }));
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearTimeout(temporizador);
    else if (atual) agendar();
  });

  if (id) {
    elemento("criacao-cena").hidden = true;
    elemento("cena-atual").hidden = false;
    elemento("link-cena").value = location.href;
    estadoBotoes();
    if (cenaCombate.idValido(id)) atualizar();
    else {
      acoes.forEach((botao) => { botao.disabled = true; });
      mostrar("Identificação de cena inválida.");
    }
  }
})();
