const repositorioFichas = (() => {
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg";
  const bruto = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg";
  const pastas = { Personagens: "personagens", NPCs: "npcs" };
  // Restringe a origem às pastas e aos nomes de ficha esperados antes de montar URLs remotas.
  const arquivoValido = (nome) => typeof nome === "string" && /^ficha-[a-z0-9-]+\.json$/i.test(nome);
  const origemValida = (origem) => origem !== null && typeof origem === "object"
    && ["Personagens", "NPCs"].includes(origem.pasta) && arquivoValido(origem.arquivo);

  function nomeLegivel(nome) {
    return nome.replace(/^ficha-/i, "").replace(/-[a-f0-9]{32}(?=\.json$)/i, "").replace(/\.json$/i, "").replace(/[-_]+/g, " ")
      .replace(/\b[a-zà-ÿ]/gi, (letra) => letra.toLocaleUpperCase("pt-BR"));
  }

  async function listar(pasta) {
    if (!pastas[pasta]) throw new Error("A pasta de personagens é inválida.");
    const resposta = await fetch(`${api}/${pastas[pasta]}?ref=master`, { headers: { Accept: "application/vnd.github+json" } });
    if (resposta.status === 404) {
      const diretorio = await fetch(`${api}?ref=master`, { headers: { Accept: "application/vnd.github+json" } });
      if (!diretorio.ok) throw new Error(`Não foi possível verificar a pasta de fichas: o GitHub respondeu com HTTP ${diretorio.status}.`);
      const entradas = await diretorio.json();
      if (!Array.isArray(entradas)) throw new Error("O repositório retornou uma lista inválida.");
      if (!entradas.some((entrada) => entrada.name === pastas[pasta])) return [];
    }
    if (!resposta.ok) throw new Error(`O GitHub respondeu com HTTP ${resposta.status}.`);
    const arquivos = await resposta.json();
    if (!Array.isArray(arquivos)) throw new Error("O repositório retornou uma lista inválida.");
    return arquivos.filter((arquivo) => arquivo.type === "file" && arquivoValido(arquivo.name));
  }

  async function ler(pasta, nome, aoUsarApi = () => {}, { exigirAtual = false } = {}) {
    if (!["Personagens", "NPCs"].includes(pasta) || !arquivoValido(nome)) {
      throw new Error("O identificador do personagem é inválido.");
    }
    // A API é alternativa para falhas de conexão ao conteúdo bruto; respostas HTTP inválidas continuam sendo erros.
    let resposta;
    try {
      resposta = await fetch(`${bruto}/${pastas[pasta]}/${encodeURIComponent(nome)}`, { cache: "no-store" });
    } catch (erro) {
      if (!(erro instanceof TypeError)) throw erro;
      console.warn("Não foi possível acessar a ficha diretamente; tentando a API do GitHub.", erro);
      aoUsarApi();
      try {
        resposta = await fetch(`${api}/${pastas[pasta]}/${encodeURIComponent(nome)}?ref=master`, {
          headers: { Accept: "application/vnd.github.raw+json" },
          cache: "no-store"
        });
      } catch (erroApi) {
        if (!(erroApi instanceof TypeError)) throw erroApi;
        throw new Error(`Não foi possível conectar ao GitHub. Verifique a internet, a data e hora do aparelho e a segurança da conexão. (${erroApi.message})`);
      }
    }
    if (!resposta.ok) throw new Error(`O GitHub respondeu com HTTP ${resposta.status}.`);
    if (exigirAtual && resposta.headers?.get("X-LancerLore-Offline") === "1") {
      throw new Error("Somente uma cópia offline está disponível; o nível local foi preservado.");
    }
    return resposta.json();
  }

  return { listar, ler, nomeLegivel, origemValida };
})();

if (typeof module !== "undefined" && module.exports) module.exports = repositorioFichas;

function criarImportadorRepositorio({ pasta, importar }) {
  const dialogo = document.querySelector(".dialogo-importar-repositorio");
  const seletor = dialogo.querySelector("select");
  const status = dialogo.querySelector(".menu-ficha-dialog-status");
  const confirmar = dialogo.querySelector(".menu-ficha-dialog-confirmar");
  const tentar = dialogo.querySelector(".menu-ficha-dialog-retry");
  const cancelar = dialogo.querySelector(".menu-ficha-dialog-cancelar");
  let arquivos = [];
  let requisicao = 0;
  let importando = false;
  let pastaSelecionada;
  let arquivoSelecionado;

  async function carregar() {
    // Descarta respostas de aberturas anteriores quando o diálogo é fechado ou outra busca começa.
    const atual = ++requisicao;
    arquivos = [];
    seletor.replaceChildren(new Option("Carregando personagens...", ""));
    seletor.disabled = true;
    confirmar.disabled = true;
    tentar.hidden = true;
    status.textContent = "Buscando fichas do repositório...";
    try {
      const lista = await repositorioFichas.listar(pastaSelecionada);
      if (atual !== requisicao) return;
      arquivos = lista.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      seletor.replaceChildren(new Option("Selecione um personagem...", ""), ...arquivos.map((arquivo) => (
        new Option(repositorioFichas.nomeLegivel(arquivo.name), arquivo.name)
      )));
      if (arquivos.some((arquivo) => arquivo.name === arquivoSelecionado)) {
        seletor.value = arquivoSelecionado;
        confirmar.disabled = false;
      }
      seletor.disabled = arquivos.length === 0;
      status.textContent = arquivos.length ? `${arquivos.length} ficha(s) disponíveis.` : "Nenhuma ficha encontrada no repositório.";
    } catch (erro) {
      if (atual !== requisicao) return;
      status.textContent = `Não foi possível carregar as fichas: ${erro.message}`;
      tentar.hidden = false;
    }
  }

  function abrir(arquivo = "") {
    pastaSelecionada = typeof pasta === "function" ? pasta() : pasta;
    arquivoSelecionado = arquivo;
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
    carregar();
  }

  seletor.addEventListener("change", () => {
    confirmar.disabled = !arquivos.some((arquivo) => arquivo.name === seletor.value);
  });
  tentar.addEventListener("click", carregar);
  cancelar.addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("cancel", (evento) => {
    if (importando) evento.preventDefault();
  });
  dialogo.addEventListener("close", () => { requisicao += 1; });
  confirmar.addEventListener("click", async () => {
    const nome = seletor.value;
    if (importando || !arquivos.some((arquivo) => arquivo.name === nome)) return;
    if (!confirm("Substituir os dados da ficha atual? Uma cópia da ficha atual será guardada neste navegador.")) return;
    importando = true;
    seletor.disabled = true;
    confirmar.disabled = true;
    cancelar.disabled = true;
    tentar.hidden = true;
    status.textContent = "Importando ficha...";
    try {
      const dados = await repositorioFichas.ler(pastaSelecionada, nome, () => {
        status.textContent = "Conexão direta indisponível; tentando pela API do GitHub.";
      });
      await importar(dados, { pasta: pastaSelecionada, arquivo: nome });
      dialogo.close();
    } catch (erro) {
      status.textContent = `Não foi possível importar a ficha: ${erro.message}`;
    } finally {
      importando = false;
      seletor.disabled = false;
      confirmar.disabled = false;
      cancelar.disabled = false;
    }
  });

  return { abrir };
}
