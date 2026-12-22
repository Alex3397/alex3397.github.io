(() => {
  const emRpg = location.pathname.includes("/rpg/");
  const pagina = location.pathname.split("/").pop();
  // Sem histórico (página aberta direto), volta para a página de nível acima.
  const destinoPadrao = !emRpg ? "index.html" : pagina === "menu-ficha.html" ? "../index.html" : "menu-ficha.html";

  function voltar() {
    if (history.length > 1) history.back();
    else location.href = destinoPadrao;
  }

  function criarBotao(classe, rotulo) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = classe;
    botao.textContent = rotulo;
    botao.addEventListener("click", voltar);
    return botao;
  }

  function criarLink(classe, destino, rotulo) {
    const link = document.createElement("a");
    link.className = classe;
    link.href = destino;
    link.textContent = rotulo;
    return link;
  }

  function voltarNaFicha() {
    const parametros = new URLSearchParams(location.search);
    const fase = parametros.get("fase");
    const id = parametros.get("id");
    const numero = Number(fase);
    if (!fase) return criarLink("botao-ficha voltar-bestiario", "bestiario.html", "Voltar ao bestiário");
    if (!id || !Number.isSafeInteger(numero) || numero < 2) {
      return criarLink("botao-ficha voltar-bestiario", "bestiario.html", "Voltar ao bestiário");
    }
    const anterior = numero === 2 ? "" : `&fase=${numero - 1}`;
    return criarLink("botao-ficha voltar-fase", `criatura.html?id=${encodeURIComponent(id)}${anterior}`, "← Fase anterior");
  }

  document.querySelectorAll(".grupo-acoes-ficha").forEach((grupo) => {
    const botaoVoltar = pagina === "criatura.html"
      ? voltarNaFicha()
      : criarBotao("botao-ficha voltar-pagina-anterior", "← Página anterior");
    grupo.prepend(botaoVoltar);
  });
})();
