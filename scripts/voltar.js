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

  const estilo = document.createElement("style");
  estilo.textContent = `
    .voltar-pagina-global {
      position: fixed; top: 8px; left: 8px; z-index: 50; padding: 6px 12px;
      border: 1px solid #dfc06c; border-radius: 2px; color: #f3efe8;
      background: rgba(23, 29, 33, 0.92); font: 14px "New Rocker", Georgia, serif;
      text-transform: uppercase; cursor: pointer;
    }
    .voltar-pagina-global:hover, .voltar-pagina-global:focus-visible { background: rgba(60, 50, 20, 0.95); }
  `;
  document.head.append(estilo);

  document.body.append(criarBotao("voltar-pagina-global", "← Voltar"));
  document.querySelectorAll(".grupo-acoes-ficha").forEach((grupo) => {
    grupo.prepend(criarBotao("botao-ficha voltar-pagina-anterior", "← Página anterior"));
  });
})();
