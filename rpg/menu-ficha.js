const urlListaPersonagens = "https://api.github.com/repos/Alex3397/LancerLore/contents/Personagens?ref=main";
const dialogoSelecao = document.querySelector(".menu-ficha-dialog");
const botaoAbrirSelecao = document.querySelector("#abrir-selecao-personagem");
const listaPersonagens = document.querySelector("#lista-personagens");
const botaoConfirmarSelecao = document.querySelector("#confirmar-selecao-personagem");
const botaoTentarNovamente = document.querySelector(".menu-ficha-dialog-retry");
const statusSelecao = document.querySelector(".menu-ficha-dialog-status");
let arquivosPersonagens = [];

function nomeLegivelPersonagem(nomeArquivo) {
  return nomeArquivo
    .replace(/^ficha-/i, "")
    .replace(/\.json$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b[a-zà-ÿ]/gi, (letra) => letra.toLocaleUpperCase("pt-BR"));
}

async function carregarListaPersonagens() {
  listaPersonagens.replaceChildren(new Option("Carregando personagens...", ""));
  listaPersonagens.disabled = true;
  botaoConfirmarSelecao.disabled = true;
  botaoTentarNovamente.hidden = true;
  statusSelecao.textContent = "Buscando fichas disponíveis...";

  try {
    const resposta = await fetch(urlListaPersonagens, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!resposta.ok) {
      throw new Error(`O GitHub respondeu com HTTP ${resposta.status}.`);
    }

    const arquivos = await resposta.json();
    if (!Array.isArray(arquivos)) {
      throw new Error("O repositório retornou uma lista inválida.");
    }

    arquivosPersonagens = arquivos.filter((arquivo) => {
      return arquivo.type === "file"
        && typeof arquivo.name === "string"
        && /^ficha-[a-z0-9-]+\.json$/i.test(arquivo.name);
    });

    if (arquivosPersonagens.length === 0) {
      listaPersonagens.replaceChildren(new Option("Nenhum personagem encontrado", ""));
      statusSelecao.textContent = "Não há fichas JSON disponíveis na pasta Personagens.";
      return;
    }

    const opcoes = [
      new Option("Selecione seu personagem...", ""),
      ...arquivosPersonagens
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map((arquivo) => new Option(nomeLegivelPersonagem(arquivo.name), arquivo.name))
    ];
    listaPersonagens.replaceChildren(...opcoes);
    listaPersonagens.disabled = false;
    statusSelecao.textContent = `${arquivosPersonagens.length} personagem(ns) disponível(is).`;
  } catch (erro) {
    listaPersonagens.replaceChildren(new Option("Lista indisponível", ""));
    statusSelecao.textContent = `Não foi possível carregar a lista: ${erro.message}`;
    botaoTentarNovamente.hidden = false;
  }
}

botaoAbrirSelecao.addEventListener("click", () => {
  dialogoSelecao.showModal();
  carregarListaPersonagens();
});

listaPersonagens.addEventListener("change", () => {
  botaoConfirmarSelecao.disabled = !listaPersonagens.value;
});

botaoTentarNovamente.addEventListener("click", carregarListaPersonagens);

dialogoSelecao.querySelectorAll("[data-fechar-dialog]").forEach((botao) => {
  botao.addEventListener("click", () => dialogoSelecao.close());
});

dialogoSelecao.addEventListener("click", (evento) => {
  if (evento.target === dialogoSelecao) dialogoSelecao.close();
});

botaoConfirmarSelecao.addEventListener("click", () => {
  const nomeArquivo = listaPersonagens.value;
  if (!arquivosPersonagens.some((arquivo) => arquivo.name === nomeArquivo)) return;

  window.location.href = `ficha-rpg-jogavel.html?personagem=${encodeURIComponent(nomeArquivo)}`;
});
