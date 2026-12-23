// Gaveta lateral esquerda da IA de combate, usada só nas páginas de edição de personagens, NPCs e criaturas.
// A IA fica na ficha (campo `ia`): { acoes: nomes das ações que ela pode usar (ausente = todas), distancia: casas em que prefere ficar do alvo (ausente = automática) }.
const gavetaIa = (() => {
  const ofensiva = (acao) => Boolean(acao.dano || acao.ataque || acao.bonusDano || acao.condicao || acao.danoSanidade);

  // Sem restrições nem distância a IA volta ao comportamento automático e o campo `ia` some da ficha.
  function montar(acoesLiberadas, distancia, invocacoes) {
    const ia = {};
    if (acoesLiberadas) ia.acoes = acoesLiberadas;
    if (Number.isSafeInteger(distancia) && distancia >= 1) ia.distancia = Math.min(30, distancia);
    if (invocacoes?.length) ia.invocacoes = invocacoes;
    return Object.keys(ia).length ? ia : undefined;
  }

  function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto) elemento.textContent = texto;
    return elemento;
  }

  // `acoes()` devolve as ações atuais da ficha; `alcance(acao)` o alcance em casas; `aoAlterar(ia | undefined)` recebe o ajuste.
  // `criatura` (opcional, só no editor de criaturas) edita o tipo: `obter()` devolve { chefe, paranormal, podeSerChefe } e `aoAlterar({ chefe, paranormal })` recebe o ajuste.
  function criar({ raiz, acoes, alcance, aoAlterar, criatura, tamanho }) {
    let ia;
    let aberta = false;
    let origemFoco = null;
    const fundo = criarElemento("div", "gaveta-ia-fundo");
    fundo.hidden = true;
    const gaveta = criarElemento("aside", "gaveta-ia");
    gaveta.id = "gaveta-ia";
    gaveta.setAttribute("aria-label", "Opções de combate");
    gaveta.inert = true;
    const cabecalho = criarElemento("header", "gaveta-ia-cabecalho");
    const fechar = criarElemento("button", "gaveta-ia-fechar", "×");
    fechar.type = "button";
    fechar.setAttribute("aria-label", "Fechar opções de combate");
    cabecalho.append(criarElemento("h2", "", "Opções de combate"), fechar);
    const corpo = criarElemento("div", "gaveta-ia-corpo");
    gaveta.append(cabecalho, corpo);
    raiz.append(fundo, gaveta);

    function emitir(caixas, nomes, campo) {
      const marcadas = caixas.filter((marca) => marca.checked).map((marca) => marca.value);
      const distancia = campo.value === "" ? undefined : Math.trunc(Number(campo.value));
      ia = montar(marcadas.length === nomes.length ? undefined : marcadas, distancia, ia?.invocacoes);
      aoAlterar(ia);
    }

    function secaoTipo({ obter, aoAlterar: aoAlterarTipo }) {
      const estado = obter();
      const secao = criarElemento("section", "gaveta-ia-secao gaveta-ia-tipo");
      secao.append(criarElemento("h3", "", "Tipo de criatura"));
      const marcas = {};
      const campos = [["paranormal", "Criatura paranormal (só existe depois do MONISTA-1)"], ...(estado.podeSerChefe ? [["chefe", "Pode ser chefe"]] : [])];
      for (const [chave, texto] of campos) {
        const rotulo = criarElemento("label", "gaveta-ia-acao");
        const marca = document.createElement("input");
        marca.type = "checkbox";
        marca.name = chave;
        marca.checked = estado[chave] === true;
        marca.addEventListener("change", () => aoAlterarTipo({ chefe: Boolean(marcas.chefe?.checked ?? estado.chefe), paranormal: Boolean(marcas.paranormal?.checked) }));
        marcas[chave] = marca;
        rotulo.append(marca, ` ${texto}`);
        secao.append(rotulo);
      }
      return secao;
    }

    function desenhar() {
      let lista = [];
      try { lista = acoes(); } catch { /* ficha incompleta: sem ações para listar */ }
      const ofensivas = lista.filter((a) => ofensiva(a) && alcance(a) > 0);
      const nomes = [...new Set(ofensivas.map((a) => a.nome))];
      const liberadas = ia?.acoes;
      const caixas = nomes.map((nome) => {
        const rotulo = criarElemento("label", "gaveta-ia-acao");
        const marca = document.createElement("input");
        marca.type = "checkbox";
        marca.value = nome;
        marca.checked = !liberadas || liberadas.includes(nome);
        rotulo.append(marca, ` ${nome} · alcance ${alcance(ofensivas.find((a) => a.nome === nome))}`);
        return { marca, rotulo };
      });
      const campo = document.createElement("input");
      campo.type = "number";
      campo.min = "1";
      campo.max = "30";
      campo.placeholder = "Automática";
      campo.id = "gaveta-ia-distancia";
      campo.value = ia?.distancia ?? "";
      const rotuloCampo = criarElemento("label", "", "Melhor distância do alvo (casas)");
      rotuloCampo.htmlFor = campo.id;
      const marcas = caixas.map(({ marca }) => marca);
      for (const marca of marcas) marca.addEventListener("change", () => emitir(marcas, nomes, campo));
      campo.addEventListener("change", () => emitir(marcas, nomes, campo));
      const secaoAcoes = criarElemento("section", "gaveta-ia-secao");
      secaoAcoes.append(criarElemento("h3", "", "Ações que a IA pode usar"),
        ...(caixas.length ? caixas.map(({ rotulo }) => rotulo) : [criarElemento("p", "gaveta-ia-dica", "Sem ações ofensivas nesta ficha.")]));
      const secaoDistancia = criarElemento("section", "gaveta-ia-secao");
      secaoDistancia.append(criarElemento("h3", "", "Posicionamento"), rotuloCampo, campo,
        criarElemento("p", "gaveta-ia-dica", "Na cena de combate e no RPG solo ela tenta terminar o movimento a essa distância e escolhe uma ação que alcance daí. Vazio = a maior distância entre as ações liberadas."));
      const secaoInvocacoes = criarElemento("section", "gaveta-ia-secao");
      const secaoTamanho = criarElemento("section", "gaveta-ia-secao");
      if (tamanho) {
        const rotulo = criarElemento("label", "", "Tamanho do personagem");
        const seletor = document.createElement("select");
        seletor.name = "tamanho-personagem";
        for (const [valor, texto] of [["0.5", "½"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]]) {
          const opcao = document.createElement("option");
          opcao.value = valor;
          opcao.textContent = texto;
          seletor.append(opcao);
        }
        seletor.value = tamanho.obter();
        seletor.addEventListener("change", () => tamanho.aoAlterar(seletor.value));
        rotulo.append(seletor);
        secaoTamanho.append(rotulo);
      }
      const invocacoes = lista.filter((acao, indice) => acao.invocacao && lista.findIndex((a) => a.invocacao && a.nome === acao.nome) === indice);
      if (invocacoes.length) secaoInvocacoes.append(criarElemento("h3", "", "Invocações"));
      for (const acao of invocacoes) {
        const grupo = criarElemento("fieldset", "gaveta-ia-invocacao");
        grupo.append(criarElemento("legend", "", acao.nome));
        const controles = {};
        const seletor = (chave, texto, opcoes, atual) => {
          const label = criarElemento("label", "", texto);
          const select = document.createElement("select");
          select.name = chave;
          for (const [valor, descricao] of opcoes) {
            const opcao = document.createElement("option");
            opcao.value = valor;
            opcao.textContent = descricao;
            select.append(opcao);
          }
          select.value = atual;
          controles[chave] = select;
          label.append(select);
          grupo.append(label);
        };
        const config = { ...acao.invocacao, ...ia?.invocacoes?.find((item) => item.nome === acao.nome) };
        seletor("gatilho", "Quando invocar", [["acao", "Usar como ação"], ["primeiroDano", "Ao receber o primeiro dano à vida"]], config.gatilho || "acao");
        seletor("equipamentosClone", "Equipamentos copiados pelo clone", [["todos", "Todos"], ["armaPrincipal", "Só a arma principal"], ["nenhum", "Nenhum"]], config.equipamentosClone || "todos");
        seletor("habilidadesClone", "Habilidades copiadas pelo clone", [["copiar", "Todas, exceto invocações"], ["nenhuma", "Nenhuma"]], config.habilidadesClone || "copiar");
        const labelMorte = criarElemento("label", "gaveta-ia-acao");
        const morte = document.createElement("input");
        morte.type = "checkbox";
        morte.name = "morreAoInvocar";
        morte.checked = config.morreAoInvocar === true;
        labelMorte.append(morte, " Morre ao invocar");
        grupo.append(labelMorte);
        const salvarInvocacao = () => {
          const configuracao = { nome: acao.nome, gatilho: controles.gatilho.value,
            equipamentosClone: controles.equipamentosClone.value, habilidadesClone: controles.habilidadesClone.value,
            morreAoInvocar: morte.checked };
          const anteriores = (ia?.invocacoes || []).filter((item) => item.nome !== acao.nome);
          ia = montar(ia?.acoes, ia?.distancia, [...anteriores, configuracao]);
          aoAlterar(ia);
        };
        Object.values(controles).forEach((controle) => controle.addEventListener("change", salvarInvocacao));
        morte.addEventListener("change", salvarInvocacao);
        secaoInvocacoes.append(grupo);
      }
      corpo.replaceChildren(...(criatura ? [secaoTipo(criatura)] : []), ...(tamanho ? [secaoTamanho] : []),
        secaoAcoes, secaoDistancia, ...(invocacoes.length ? [secaoInvocacoes] : []));
    }

    function abrir() {
      if (aberta) return;
      aberta = true;
      origemFoco = document.activeElement;
      desenhar();
      gaveta.inert = false;
      gaveta.classList.add("aberta");
      fundo.hidden = false;
      fechar.focus({ preventScroll: true });
    }

    function fecharGaveta() {
      if (!aberta) return;
      aberta = false;
      gaveta.classList.remove("aberta");
      gaveta.inert = true;
      fundo.hidden = true;
      if (origemFoco instanceof HTMLElement && document.contains(origemFoco)) origemFoco.focus({ preventScroll: true });
    }

    fechar.addEventListener("click", fecharGaveta);
    fundo.addEventListener("click", fecharGaveta);
    document.addEventListener("keydown", (evento) => { if (aberta && evento.key === "Escape") fecharGaveta(); });

    return { abrir, fechar: fecharGaveta, carregar: (novo) => { ia = novo; if (aberta) desenhar(); }, coletar: () => ia };
  }

  return { criar, montar, ofensiva };
})();

if (typeof module !== "undefined" && module.exports) module.exports = gavetaIa;
