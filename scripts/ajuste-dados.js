// Controle flutuante para adicionar (vantagem) ou remover (desvantagem) dados das próximas rolagens.
(() => {
  let ajuste = 0;
  const limiteRemocao = rolagemPura.LIMITE_REMOCAO;
  const controle = document.createElement("div");
  controle.className = "ajuste-dados";
  controle.setAttribute("role", "group");
  controle.setAttribute("aria-label", "Vantagem ou desvantagem nas rolagens");
  controle.innerHTML = `<span class="ajuste-dados-titulo">Dados extras</span>
    <button type="button" class="ajuste-dados-menos" aria-label="Remover um dado (desvantagem)">−</button>
    <output class="ajuste-dados-valor" aria-live="polite">0</output>
    <button type="button" class="ajuste-dados-mais" aria-label="Adicionar um dado (vantagem)">+</button>
    <button type="button" class="ajuste-dados-zerar" aria-label="Zerar ajuste de dados">0</button>`;
  const valor = controle.querySelector(".ajuste-dados-valor");

  function atualizar(novo) {
    ajuste = Math.max(-limiteRemocao, novo);
    valor.textContent = ajuste > 0 ? `+${ajuste}` : String(ajuste);
    controle.dataset.estado = ajuste > 0 ? "vantagem" : ajuste < 0 ? "desvantagem" : "neutro";
    controle.title = ajuste > 0 ? `Vantagem: +${ajuste} dado(s) por rolagem`
      : ajuste < 0 ? `Desvantagem: ${ajuste} dado(s) por rolagem` : "Sem vantagem ou desvantagem";
  }

  controle.querySelector(".ajuste-dados-menos").addEventListener("click", () => atualizar(ajuste - 1));
  controle.querySelector(".ajuste-dados-mais").addEventListener("click", () => atualizar(ajuste + 1));
  controle.querySelector(".ajuste-dados-zerar").addEventListener("click", () => atualizar(0));
  atualizar(0);
  document.body.append(controle);

  // Só aparece enquanto o jogador seleciona dados para rolar.
  const barraSelecao = ".acoes-selecao-dados:not([hidden]), .acoes-selecao-criatura:not([hidden])";
  const atualizarVisibilidade = () => {
    const oculto = !document.querySelector(barraSelecao);
    // Reatribuir o mesmo valor dispararia o observador de novo, em laço infinito.
    if (controle.hidden !== oculto) controle.hidden = oculto;
  };
  new MutationObserver(atualizarVisibilidade).observe(document.body, {
    subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"]
  });
  atualizarVisibilidade();

  const quantidades = (grupos) => rolagemPura.quantidadesAjustadas(grupos, ajuste);

  window.ajusteDados = { valor: () => ajuste, quantidades };
})();
