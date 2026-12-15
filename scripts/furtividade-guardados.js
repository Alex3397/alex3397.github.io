const furtividadeGuardados = (() => {
  const LIMITE = 6;

  function dadoValido(dado) {
    return dado !== null && typeof dado === "object" && !Array.isArray(dado)
      && Number.isInteger(dado.lados) && dado.lados >= 2 && dado.lados <= 20 && dado.lados % 2 === 0
      && Number.isInteger(dado.valor) && dado.valor >= 1 && dado.valor <= dado.lados;
  }

  function valido(lista) {
    return lista === undefined || (Array.isArray(lista) && lista.length <= LIMITE && lista.every(dadoValido));
  }

  function adicionar(lista, dado) {
    if (!dadoValido(dado)) throw new Error("O dado de Furtividade é inválido.");
    if (lista.length >= LIMITE) throw new Error(`Já existem ${LIMITE} dados de Furtividade guardados.`);
    return [...lista, { lados: dado.lados, valor: dado.valor }];
  }

  function consumir(lista, indice) {
    if (!Number.isInteger(indice) || indice < 0 || indice >= lista.length) throw new Error("Dado guardado inexistente.");
    return lista.filter((_, posicao) => posicao !== indice);
  }

  // Mini-painel fixo com os dados guardados; cada toque em um dado o consome e notifica o salvamento.
  function criar({ raiz, aoAlterar }) {
    let lista = [];
    const painel = document.createElement("section");
    painel.className = "dados-guardados-furtividade";
    painel.setAttribute("aria-label", "Dados guardados de Furtividade");
    painel.hidden = true;
    const titulo = document.createElement("strong");
    titulo.textContent = "Furtividade guardada";
    const dados = document.createElement("div");
    dados.className = "dados-guardados-lista";
    const status = document.createElement("span");
    status.className = "texto-acessivel";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    painel.append(titulo, dados, status);
    raiz.append(painel);

    function desenhar() {
      dados.replaceChildren(...lista.map((dado, indice) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "dado-guardado-furtividade";
        botao.textContent = `d${dado.lados}: ${dado.valor}`;
        botao.title = "Usar este dado (ele será consumido)";
        botao.setAttribute("aria-label", `Usar dado guardado d${dado.lados} com valor ${dado.valor}`);
        botao.addEventListener("click", () => usar(indice, botao));
        return botao;
      }));
      painel.hidden = lista.length === 0;
    }

    function usar(indice, botao) {
      const dado = lista[indice];
      if (!dado) return;
      lista = consumir(lista, indice);
      status.textContent = `Dado de Furtividade usado: d${dado.lados} = ${dado.valor}. Restam ${lista.length}.`;
      botao.classList.add("dado-guardado-usado");
      dados.querySelectorAll("button").forEach((outro) => { outro.disabled = true; });
      // Dá tempo para a animação de consumo antes de remover o botão.
      setTimeout(desenhar, 220);
      aoAlterar();
    }

    return {
      guardar(dado) {
        if (lista.length >= LIMITE) return false;
        lista = adicionar(lista, dado);
        desenhar();
        status.textContent = `Dado de Furtividade guardado: d${dado.lados} = ${dado.valor}. Guardados: ${lista.length}/${LIMITE}.`;
        aoAlterar();
        return true;
      },
      carregar(dados) {
        lista = Array.isArray(dados) ? dados.map((dado) => ({ lados: dado.lados, valor: dado.valor })) : [];
        desenhar();
      },
      // Usa todos os dados guardados de uma vez (ataques) e devolve os valores consumidos.
      consumirTodos() {
        const usados = lista.map((dado) => ({ ...dado }));
        if (!usados.length) return usados;
        lista = [];
        desenhar();
        status.textContent = `Dados de Furtividade usados no ataque: ${usados.map((dado) => `d${dado.lados} = ${dado.valor}`).join(", ")}.`;
        aoAlterar();
        return usados;
      },
      coletar: () => lista.map((dado) => ({ ...dado })),
      quantidade: () => lista.length
    };
  }

  return { LIMITE, valido, adicionar, consumir, criar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = furtividadeGuardados;
