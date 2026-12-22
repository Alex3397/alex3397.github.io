(() => {
  let controle = document.querySelector(".controle-tela-cheia, .controle-tela-cheia-menu-ficha, .controle-tela-cheia-ficha-editavel, .controle-tela-cheia-localizacoes");
  if (!controle) {
    controle = document.createElement("div");
    controle.className = "controle-tela-cheia-automatico";
    controle.innerHTML = '<button class="botao-tela-cheia" type="button" aria-pressed="false">Tela cheia</button><p class="status-tela-cheia" role="status" hidden></p>';
    document.body.append(controle);
  }
  const botao = controle.querySelector(".botao-tela-cheia");
  const status = controle.querySelector(".status-tela-cheia");

  function atualizar() {
    const ativa = Boolean(document.fullscreenElement);
    botao.textContent = ativa ? "Sair da tela cheia" : "Tela cheia";
    botao.setAttribute("aria-pressed", String(ativa));
    botao.hidden = ativa;
    controle.hidden = ativa;
  }

  botao.addEventListener("click", async () => {
    status.hidden = true;
    if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) {
      status.textContent = "Tela cheia indisponível neste navegador.";
      status.hidden = false;
      return;
    }

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (erro) {
      status.textContent = `Não foi possível alterar a tela cheia: ${erro.message}`;
      status.hidden = false;
    }
  });

  document.addEventListener("fullscreenchange", atualizar);
  atualizar();
})();
