// Troca as opções de um <select> só quando o conteúdo mudou: refazer a lista idêntica a cada redesenho fecha a lista aberta no celular.
const opcoesSelect = (() => {
  const assinatura = (nos) => JSON.stringify(nos.map((n) => (n.tagName === "OPTGROUP"
    ? [n.label, [...n.children].map((o) => [o.value, o.textContent])]
    : [n.value, n.textContent, n.defaultSelected])));

  // Devolve true se trocou. Sem opção marcada pelo chamador, mantém a seleção anterior quando ela ainda existe.
  function atualizar(select, nos) {
    const nova = assinatura(nos);
    if (select.dataset.opcoes === nova) return false;
    const anterior = select.value;
    select.replaceChildren(...nos);
    select.dataset.opcoes = nova;
    if (![...select.options].some((o) => o.defaultSelected) && [...select.options].some((o) => o.value === anterior)) select.value = anterior;
    return true;
  }

  return { atualizar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = opcoesSelect;
