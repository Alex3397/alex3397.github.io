// Regras sugeridas (para playtest) das propriedades de arma e das características de armadura. Módulo puro, sem DOM.
// Cada entrada descreve o efeito mecânico no modo solo e na cena de combate; `nota` marca o que fica por conta da narração.
const propriedadesEquipamento = (() => {
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

  // teste/dano: bônus no ataque; iniciativa: bônus na iniciativa; alcanceExtra: casas a mais; alcanceMin: alcance mínimo em casas (arremesso);
  // perfura: armadura do alvo ignorada; naoLetal: o golpe nunca reduz o alvo a menos de 1 PV.
  const arma = {
    "Leve": { iniciativa: 1, descricao: "+1 na iniciativa." },
    "Pesada": { teste: -1, dano: 2, descricao: "−1 no teste e +2 de dano." },
    "Duas mãos": { dano: 2, descricao: "+2 de dano; ocupa as duas mãos." },
    "Versátil": { dano: 1, descricao: "+1 de dano (empunhadura ajustada à situação)." },
    "Alcance": { alcanceExtra: 1, descricao: "+1 casa de alcance." },
    "Arremesso": { alcanceMin: 3, descricao: "pode ser arremessada a até 3 casas; a arma cai no chão do alvo." },
    "Rápida": { iniciativa: 2, descricao: "+2 na iniciativa." },
    "Precisa": { teste: 2, descricao: "+2 no teste de ataque." },
    "Brutal": { dano: 3, teste: -1, descricao: "+3 de dano e −1 no teste." },
    "Não letal": { naoLetal: true, descricao: "nunca reduz o alvo a menos de 1 PV." },
    "Quebra-armadura": { perfura: 2, descricao: "ignora 2 pontos da armadura do alvo." },
    "Mágica": { teste: 1, descricao: "+1 no teste de ataque; conta como dano mágico." },
    "Canalizadora": { dano: 1, descricao: "+1 de dano; serve de foco para rituais." },
    "Área": { nota: true, descricao: "atinge também quem está ao redor do alvo: o mestre/jogador rola o dano para cada um." },
    "Recarga": { nota: true, descricao: "depois de atacar, gaste o próximo turno recarregando." },
    "Sokar": { nota: true, descricao: "propriedade especial: aplique o efeito descrito na própria arma." },
    "Vampírica": { descricao: "cura o portador com a porcentagem do dano causado (`porcentagemRouboVida`)." }
  };

  // reducao: Defesa extra; pericias: bônus fixo nos testes; imunidades e passivas usam as condições da cena de combate.
  const armadura = {
    "Leve": { nota: true, descricao: "peça leve: sem efeito extra além da categoria." },
    "Reforçada": { reducao: 1, descricao: "+1 de redução de dano." },
    "Flexível": { pericias: { acrobacia: 1, atletismo: 1 }, descricao: "+1 em Acrobacia e Atletismo." },
    "Silenciosa": { pericias: { furtividade: 1 }, descricao: "+1 em Furtividade." },
    "Camuflada": { pericias: { furtividade: 1 }, descricao: "+1 em Furtividade." },
    "Oculta": { pericias: { furtividade: 1 }, descricao: "+1 em Furtividade; não aparece à primeira vista." },
    "Impermeável": { nota: true, descricao: "ignora chuva, lama e água: sem penalidades de clima molhado." },
    "Isolante": { nota: true, descricao: "protege de choques e de temperaturas extremas por contato." },
    "Resistente a fogo": { imunidades: ["em chamas"], descricao: "imune a em chamas." },
    "Resistente a frio": { imunidades: ["lento"], descricao: "imune a lento." },
    "Resistente a veneno": { imunidades: ["envenenado"], descricao: "imune a envenenado." },
    "Resistente a maldições": { imunidades: ["amedrontado"], descricao: "imune a amedrontado." },
    "Mágica": { reducao: 1, descricao: "+1 de redução de dano." },
    "Absorvente": { reducao: 1, descricao: "+1 de redução de dano." },
    "Regenerativa": { passivas: ["regenerando"], descricao: "regenera PV a cada turno (condição regenerando)." }
  };
  const apelidosArmadura = { "resistencia a frio": "Resistente a frio", "resistencia a fogo": "Resistente a fogo", "resistencia a veneno": "Resistente a veneno", "resistencia a maldicoes": "Resistente a maldições" };

  const indice = (tabela, apelidos = {}) => new Map([...Object.keys(tabela).map((nome) => [normalizar(nome), nome]),
    ...Object.entries(apelidos).map(([apelido, nome]) => [apelido, nome])]);
  const indiceArma = indice(arma);
  const indiceArmadura = indice(armadura, apelidosArmadura);
  const nomesConhecidos = (lista, mapa) => [...new Set((Array.isArray(lista) ? lista : []).map((n) => mapa.get(normalizar(n))).filter(Boolean))];

  // Troca grafias antigas e sem acento pelo nome da tabela; nomes desconhecidos ficam como estão.
  const atualizarNomes = (lista, tipo) => {
    const mapa = tipo === "arma" ? indiceArma : indiceArmadura;
    return [...new Set((Array.isArray(lista) ? lista : []).map((nome) => mapa.get(normalizar(nome)) || nome))];
  };

  function efeitoArma(propriedades) {
    const total = { teste: 0, dano: 0, iniciativa: 0, alcanceExtra: 0, alcanceMin: 0, perfura: 0, naoLetal: false, aplicadas: [], notas: [] };
    for (const nome of nomesConhecidos(propriedades, indiceArma)) {
      const e = arma[nome];
      for (const campo of ["teste", "dano", "iniciativa", "alcanceExtra", "perfura"]) total[campo] += e[campo] || 0;
      total.alcanceMin = Math.max(total.alcanceMin, e.alcanceMin || 0);
      total.naoLetal = total.naoLetal || Boolean(e.naoLetal);
      (e.nota ? total.notas : total.aplicadas).push(`${nome}: ${e.descricao}`);
    }
    return total;
  }

  function efeitoArmadura(caracteristicas) {
    const total = { reducao: 0, pericias: {}, imunidades: [], passivas: [], aplicadas: [], notas: [] };
    for (const nome of nomesConhecidos(caracteristicas, indiceArmadura)) {
      const e = armadura[nome];
      total.reducao += e.reducao || 0;
      for (const [pericia, bonus] of Object.entries(e.pericias || {})) total.pericias[pericia] = (total.pericias[pericia] || 0) + bonus;
      total.imunidades.push(...(e.imunidades || []));
      total.passivas.push(...(e.passivas || []));
      (e.nota ? total.notas : total.aplicadas).push(`${nome}: ${e.descricao}`);
    }
    total.imunidades = [...new Set(total.imunidades)];
    total.passivas = [...new Set(total.passivas)];
    return total;
  }

  // Condições escolhíveis como passivas ou imunidades de armadura; as chaves são os tipos de condição do combate.
  const condicoes = {
    "lento": { rotulo: "Lento", descricao: "Metade do movimento." },
    "imobilizado": { rotulo: "Imobilizado", descricao: "Sem movimento." },
    "atordoado": { rotulo: "Atordoado", descricao: "Perde o turno." },
    "cego": { rotulo: "Cego", descricao: "Alcance máximo 1." },
    "silenciado": { rotulo: "Silenciado", descricao: "Sem habilidades e rituais." },
    "desarmado": { rotulo: "Desarmado", descricao: "Sem armas." },
    "amedrontado": { rotulo: "Amedrontado", descricao: "Dado de medo d20." },
    "enfraquecido": { rotulo: "Enfraquecido", descricao: "−2 no dano." },
    "derrubado": { rotulo: "Derrubado", descricao: "Metade do movimento, alcance 1." },
    "vulneravel": { rotulo: "Vulnerável", descricao: "Ignora a armadura." },
    "sangrando": { rotulo: "Sangrando", descricao: "−2 PV por turno." },
    "em chamas": { rotulo: "Em chamas", descricao: "−3 PV por turno." },
    "envenenado": { rotulo: "Envenenado", descricao: "−2 PV por turno." },
    "abalado": { rotulo: "Abalado", descricao: "−1 nos testes." },
    "alquebrado": { rotulo: "Alquebrado", descricao: "−2 nos testes, −1 no dano." },
    "apavorado": { rotulo: "Apavorado", descricao: "Dado de medo e metade do movimento." },
    "debilitado": { rotulo: "Debilitado", descricao: "−2 nos testes e no dano." },
    "fatigado": { rotulo: "Fatigado", descricao: "Metade do movimento, −1 nos testes." },
    "exausto": { rotulo: "Exausto", descricao: "Metade do movimento, −2 nos testes e no dano." },
    "paralisado": { rotulo: "Paralisado", descricao: "Perde o turno, sem armadura." },
    "inconsciente": { rotulo: "Inconsciente", descricao: "Perde o turno, sem armadura." },
    "indefeso": { rotulo: "Indefeso", descricao: "Sem armadura, −2 nos testes." },
    "petrificado": { rotulo: "Petrificado", descricao: "Perde o turno, +3 de armadura." },
    "confuso": { rotulo: "Confuso", descricao: "−2 nos testes, alvo aleatório." },
    "fascinado": { rotulo: "Fascinado", descricao: "Não age contra ninguém." },
    "enjoado": { rotulo: "Enjoado", descricao: "−1 nos testes e no dano." },
    "doente": { rotulo: "Doente", descricao: "−1 PV por turno, −1 nos testes." },
    "ofuscado": { rotulo: "Ofuscado", descricao: "−2 nos testes." },
    "surdo": { rotulo: "Surdo", descricao: "Não ouve conversas." },
    "emaranhado": { rotulo: "Emaranhado", descricao: "Metade do movimento, −2 nos testes." },
    "agarrado": { rotulo: "Agarrado", descricao: "Sem movimento, −2 nos testes." },
    "desprevenido": { rotulo: "Desprevenido", descricao: "−2 de armadura." },
    "regenerando": { rotulo: "Regenerando", descricao: "+2 PV por turno." },
    "regeneracao de determinacao": { rotulo: "Regeneração de Determinação", descricao: "+2 PD por turno." },
    "protegido": { rotulo: "Protegido", descricao: "+2 de armadura." },
    "inspirado": { rotulo: "Inspirado", descricao: "+2 nos testes." },
    "acelerado": { rotulo: "Acelerado", descricao: "+2 de movimento." },
    "fortalecido": { rotulo: "Fortalecido", descricao: "+2 no dano." }
  };

  if (typeof regrasCatalogo !== "undefined") {
    const padroes = { arma: structuredClone(arma), armadura: structuredClone(armadura), condicao: structuredClone(condicoes) };
    regrasCatalogo.assinar((regras) => {
      for (const [tipo, tabela] of [["arma", arma], ["armadura", armadura], ["condicao", condicoes]]) {
        for (const chave of Object.keys(tabela)) delete tabela[chave];
        Object.assign(tabela, structuredClone(padroes[tipo]));
        for (const regra of regras.filter((r) => r.tipo === tipo)) {
          tabela[regra.chave] = tipo === "condicao"
            ? { rotulo: regra.nome, descricao: regra.descricao }
            : { ...tabela[regra.chave], ...regra.parametros, rotulo: regra.nome, descricao: regra.descricao };
        }
      }
      indiceArma.clear();
      indiceArmadura.clear();
      for (const [chave, valor] of indice(arma)) indiceArma.set(chave, valor);
      for (const [chave, valor] of indice(armadura, apelidosArmadura)) indiceArmadura.set(chave, valor);
    });
  }

  // Lista de caixas com todas as opções e a regra de cada uma (só no navegador). Valores fora da tabela
  // (fichas antigas) continuam marcáveis. `aoAlterar` recebe a lista marcada.
  function criarSeletor({ titulo, tabela, atuais, aoAlterar }) {
    const lista = Array.isArray(atuais) ? atuais : [];
    const nomes = [...Object.keys(tabela), ...lista.filter((nome) => !(nome in tabela))];
    const grupo = document.createElement("fieldset");
    grupo.className = "campo-marcas";
    const legenda = document.createElement("legend");
    legenda.textContent = titulo;
    grupo.append(legenda);
    const caixas = nomes.map((nome) => {
      const rotulo = document.createElement("label");
      rotulo.className = "opcao-marca";
      const caixa = document.createElement("input");
      caixa.type = "checkbox";
      caixa.value = nome;
      caixa.checked = lista.includes(nome);
      const texto = document.createElement("span");
      texto.textContent = tabela[nome]?.rotulo || nome;
      const regra = document.createElement("small");
      regra.textContent = tabela[nome]?.descricao || "Sem regra definida no solo.";
      rotulo.append(caixa, texto, regra);
      grupo.append(rotulo);
      return caixa;
    });
    grupo.addEventListener("change", () => aoAlterar(caixas.filter((c) => c.checked).map((c) => c.value)));
    return grupo;
  }

  return { arma, armadura, efeitoArma, efeitoArmadura, condicoes, atualizarNomes, criarSeletor };
})();

if (typeof module !== "undefined" && module.exports) module.exports = propriedadesEquipamento;
