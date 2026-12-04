const pastasFichas = { jogador: "Personagens", mestre: "NPCs" };
const dialogoSelecao = document.querySelector(".menu-ficha-dialog");
const botaoAbrirSelecao = document.querySelector("#abrir-selecao-personagem");
const botaoAbrirNPCs = document.querySelector("#abrir-selecao-npc");
const tituloMenu = document.querySelector("#titulo-menu-ficha");
const modoSelecao = document.querySelector("#modo-selecao-personagem");
const tituloSelecao = document.querySelector("#titulo-selecao-personagem");
const rotuloSelecao = document.querySelector(".menu-ficha-select-label");
const listaPersonagens = document.querySelector("#lista-personagens");
const botaoConfirmarSelecao = document.querySelector("#confirmar-selecao-personagem");
const botaoTentarNovamente = document.querySelector(".menu-ficha-dialog-retry");
const statusSelecao = document.querySelector(".menu-ficha-dialog-status");
let arquivosPersonagens = [];
let fichasLocais = [];
let tipoSelecao = "jogador";
let requisicaoAtual = 0;

function nomeLegivelPersonagem(nomeArquivo) {
  return nomeArquivo
    .replace(/^ficha-/i, "")
    .replace(/\.json$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b[a-zà-ÿ]/gi, (letra) => letra.toLocaleUpperCase("pt-BR"));
}

async function carregarListaPersonagens() {
  const requisicao = ++requisicaoAtual;
  const pasta = pastasFichas[tipoSelecao];
  const mestre = tipoSelecao === "mestre";
  arquivosPersonagens = [];
  fichasLocais = [];
  listaPersonagens.replaceChildren(new Option(mestre ? "Carregando NPCs..." : "Carregando personagens...", ""));
  listaPersonagens.disabled = true;
  botaoConfirmarSelecao.disabled = true;
  botaoTentarNovamente.hidden = true;
  statusSelecao.textContent = "Buscando fichas disponíveis...";

  let erroLocal = "";
  try {
    const fichas = await armazenamentoFichas.listar();
    if (requisicao !== requisicaoAtual) return;
    fichasLocais = fichas.filter((ficha) => mestre
      ? ficha.id.startsWith("remoto:npc:")
      : ficha.id.startsWith("local-") || ficha.id.startsWith("remoto:ficha-"));
    atualizarOpcoes(mestre);
  } catch (erro) {
    if (requisicao !== requisicaoAtual) return;
    erroLocal = `Não foi possível carregar as fichas deste navegador: ${erro.message}`;
    statusSelecao.textContent = erroLocal;
    botaoTentarNovamente.hidden = false;
  }

  try {
    const resposta = await fetch(`https://api.github.com/repos/Alex3397/LancerLore/contents/${pasta}?ref=main`, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!resposta.ok) {
      throw new Error(`O GitHub respondeu com HTTP ${resposta.status}.`);
    }

    const arquivos = await resposta.json();
    if (requisicao !== requisicaoAtual) return;
    if (!Array.isArray(arquivos)) {
      throw new Error("O repositório retornou uma lista inválida.");
    }

    arquivosPersonagens = arquivos.filter((arquivo) => {
      return arquivo.type === "file"
        && typeof arquivo.name === "string"
        && /^ficha-[a-z0-9-]+\.json$/i.test(arquivo.name);
    });

    atualizarOpcoes(mestre);
    const mensagem = mestre
      ? `${fichasLocais.length} NPC(s) neste navegador e ${arquivosPersonagens.length} no repositório.`
      : `${fichasLocais.length} ficha(s) neste navegador e ${arquivosPersonagens.length} no repositório.`;
    statusSelecao.textContent = erroLocal ? `${erroLocal} ${mensagem}` : mensagem;
  } catch (erro) {
    if (requisicao !== requisicaoAtual) return;
    atualizarOpcoes(mestre);
    statusSelecao.textContent = `${erroLocal ? `${erroLocal} ` : ""}Não foi possível carregar as fichas do repositório: ${erro.message}`;
    botaoTentarNovamente.hidden = false;
  }
}

function atualizarOpcoes(mestre) {
  const selecionado = listaPersonagens.value;
  const opcoes = [
    new Option(mestre ? "Selecione um NPC..." : "Selecione seu personagem...", ""),
    ...fichasLocais
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map((ficha) => new Option(`${ficha.nome.trim() || "Personagem sem nome"} (neste navegador)`, ficha.id)),
    ...arquivosPersonagens
      .filter((arquivo) => !fichasLocais.some((ficha) => ficha.id === `remoto:${mestre ? "npc:" : ""}${arquivo.name}`))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      .map((arquivo) => new Option(nomeLegivelPersonagem(arquivo.name), arquivo.name))
  ];
  listaPersonagens.replaceChildren(...opcoes);
  listaPersonagens.value = opcoes.some((opcao) => opcao.value === selecionado) ? selecionado : "";
  listaPersonagens.disabled = opcoes.length === 1;
  botaoConfirmarSelecao.disabled = !listaPersonagens.value;
}

function abrirSelecao(tipo) {
  tipoSelecao = tipo;
  const mestre = tipo === "mestre";
  modoSelecao.textContent = mestre ? "Modo mestre" : "Modo jogador";
  tituloSelecao.textContent = mestre ? "Escolha um NPC" : "Escolha seu personagem";
  rotuloSelecao.textContent = mestre ? "NPC" : "Personagem";
  dialogoSelecao.showModal();
  carregarListaPersonagens();
}

botaoAbrirSelecao.addEventListener("click", () => abrirSelecao("jogador"));
botaoAbrirNPCs.addEventListener("click", () => abrirSelecao("mestre"));

function alternarOpcaoMestre() {
  botaoAbrirNPCs.hidden = !botaoAbrirNPCs.hidden;
}

document.addEventListener("keydown", (evento) => {
  if (evento.ctrlKey && evento.shiftKey && !evento.altKey && !evento.metaKey && evento.code === "KeyF" && !evento.repeat) {
    evento.preventDefault();
    alternarOpcaoMestre();
  }
});

let temporizadorToque;
let inicioToque;

function cancelarToque() {
  clearTimeout(temporizadorToque);
  temporizadorToque = undefined;
  inicioToque = undefined;
}

tituloMenu.addEventListener("touchstart", (evento) => {
  cancelarToque();
  if (evento.touches.length !== 1) return;
  inicioToque = { x: evento.touches[0].clientX, y: evento.touches[0].clientY };
  temporizadorToque = setTimeout(() => {
    alternarOpcaoMestre();
    if (!botaoAbrirNPCs.hidden) {
      botaoAbrirNPCs.scrollIntoView({ block: "nearest" });
    }
    cancelarToque();
  }, 800);
}, { passive: true });

tituloMenu.addEventListener("touchmove", (evento) => {
  if (!inicioToque || evento.touches.length !== 1
      || Math.hypot(evento.touches[0].clientX - inicioToque.x, evento.touches[0].clientY - inicioToque.y) > 10) {
    cancelarToque();
  }
}, { passive: true });

tituloMenu.addEventListener("touchend", cancelarToque);
tituloMenu.addEventListener("touchcancel", cancelarToque);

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
  if (fichasLocais.some((ficha) => ficha.id === nomeArquivo)) {
    if (nomeArquivo.startsWith("local-")) {
      window.location.href = `ficha-rpg-jogavel.html?local=${encodeURIComponent(nomeArquivo)}`;
    } else {
      const nome = nomeArquivo.slice(tipoSelecao === "mestre" ? "remoto:npc:".length : "remoto:".length);
      const tipo = tipoSelecao === "mestre" ? "&tipo=npc" : "";
      window.location.href = `ficha-rpg-jogavel.html?personagem=${encodeURIComponent(nome)}${tipo}`;
    }
    return;
  }
  if (!arquivosPersonagens.some((arquivo) => arquivo.name === nomeArquivo)) return;

  const tipo = tipoSelecao === "mestre" ? "&tipo=npc" : "";
  window.location.href = `ficha-rpg-jogavel.html?personagem=${encodeURIComponent(nomeArquivo)}${tipo}`;
});
