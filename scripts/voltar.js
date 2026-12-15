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

  document.querySelectorAll(".grupo-acoes-ficha").forEach((grupo) => {
    grupo.prepend(criarBotao("botao-ficha voltar-pagina-anterior", "← Página anterior"));
  });
})();
