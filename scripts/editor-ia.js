// Editor da IA de um combatente (cena de combate e combate solo): quais ações ele pode usar e a distância em que prefere ficar do alvo.
const editorIa = (() => {
  const ofensiva = (acao) => Boolean(acao.dano || acao.ataque || acao.bonusDano || acao.condicao || acao.danoSanidade);

  // Normaliza o que o editor devolve: sem restrições nem distância a IA volta ao comportamento automático (campo `ia` removido).
  function montar(acoesLiberadas, distancia) {
    const ia = {};
    if (acoesLiberadas) ia.acoes = acoesLiberadas;
    if (Number.isSafeInteger(distancia) && distancia >= 1) ia.distancia = Math.min(30, distancia);
    return Object.keys(ia).length ? ia : null;
  }

  // `acoes`: ações do combatente; `aoMudar(ia | null)` recebe o novo ajuste; `alcance(acao)` devolve o alcance em casas.
  function criar({ combatente, acoes, alcance, aoMudar, aberto = false, aoAlternar = () => {} }) {
    const detalhes = document.createElement("details");
    detalhes.className = "editor-ia";
    detalhes.open = aberto;
    detalhes.addEventListener("toggle", () => aoAlternar(detalhes.open));
    const titulo = document.createElement("summary");
    titulo.textContent = `IA de ${combatente.nome}`;
    const ofensivas = acoes.filter((a) => ofensiva(a) && alcance(a) > 0);
    const nomes = [...new Set(ofensivas.map((a) => a.nome))];
    const liberadas = combatente.ia?.acoes;
    const caixas = nomes.map((nome) => {
      const rotulo = document.createElement("label");
      rotulo.className = "marca";
      const marca = document.createElement("input");
      marca.type = "checkbox";
      marca.value = nome;
      marca.checked = !liberadas || liberadas.includes(nome);
      const acao = ofensivas.find((a) => a.nome === nome);
      rotulo.append(marca, ` ${nome} · alcance ${alcance(acao)}`);
      return { marca, rotulo };
    });
    const campo = document.createElement("input");
    campo.type = "number";
    campo.min = "1";
    campo.max = "30";
    campo.placeholder = "Automática";
    campo.value = combatente.ia?.distancia ?? "";
    const idCampo = `ia-distancia-${combatente.id || Math.random().toString(36).slice(2)}`;
    campo.id = idCampo;
    const rotuloCampo = document.createElement("label");
    rotuloCampo.htmlFor = idCampo;
    rotuloCampo.textContent = "Melhor distância do alvo (casas)";
    const dica = document.createElement("p");
    dica.className = "editor-ia-dica";
    dica.textContent = "A criatura tenta terminar o movimento a essa distância e escolhe uma ação que alcance daí. Vazio = a maior distância entre as ações liberadas.";
    const emitir = () => {
      const marcadas = caixas.filter(({ marca }) => marca.checked).map(({ marca }) => marca.value);
      const distancia = campo.value === "" ? undefined : Math.trunc(Number(campo.value));
      aoMudar(montar(marcadas.length === nomes.length ? undefined : marcadas, distancia));
    };
    for (const { marca } of caixas) marca.addEventListener("change", emitir);
    campo.addEventListener("change", emitir);
    detalhes.append(titulo, ...(caixas.length ? caixas.map(({ rotulo }) => rotulo) : [Object.assign(document.createElement("p"), { textContent: "Sem ações ofensivas." })]), rotuloCampo, campo, dica);
    return detalhes;
  }

  return { criar, montar, ofensiva };
})();

if (typeof module !== "undefined" && module.exports) module.exports = editorIa;
