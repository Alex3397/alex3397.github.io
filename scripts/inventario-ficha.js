const inventarioFicha = ((equipamentos) => {
  const categoriasRig = new Set(["municao", "cura", "tatico", "ritualistico"]);
  const periciasPeso = new Set(["fisico", "acrobacia", "atletismo", "furtividade", "luta", "vigor", "pontaria"]);
  const periciasVolume = new Set(["acrobacia", "atletismo", "furtividade", "luta"]);
  const periciasArmadura = new Set(["acrobacia", "atletismo", "furtividade", "vigor"]);
  const inteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor > 0;
  const pesoValido = (valor) => typeof valor === "number" && Number.isFinite(valor) && valor >= 0;
  const categoriasItem = new Set(["consumivel", "municao", "ritualistico", "ferramenta", "cura", "tatico"]);

  function bolsosVazios() {
    return { nome: "Bolsos", descricao: "Espaço das roupas.", peso: 0, colunas: 2, linhas: 2, equipado: true, itens: [] };
  }

  function vazio() {
    return { mochila: null, rig: null, bolsos: bolsosVazios() };
  }

  function dimensoes(item) {
    const largura = item.largura === undefined ? 1 : item.largura;
    const altura = item.altura === undefined ? 1 : item.altura;
    const peso = item.peso === undefined ? 1 : item.peso;
    if (!inteiroPositivo(largura) || !inteiroPositivo(altura) || !pesoValido(peso)) {
      throw new Error("O item deve ter dimensões inteiras positivas e peso não negativo.");
    }
    return { ...item, largura, altura, peso };
  }

  function itemCatalogoValido(item) {
    return Boolean(item && typeof item === "object" && !Array.isArray(item)
      && typeof item.nome === "string" && item.nome.trim() && typeof item.descricao === "string"
      && categoriasItem.has(item.categoria) && typeof item.empilhavel === "boolean"
      && inteiroPositivo(item.largura) && inteiroPositivo(item.altura) && pesoValido(item.peso)
      && equipamentos.imagemValida(item.imagem));
  }

  // Um pergaminho guarda um ritual completo; usar ou aprender consome o pergaminho.
  function pergaminhoValido(item) {
    const { ritual, custoAprender, ...resto } = item;
    if (custoAprender !== undefined && (!Number.isInteger(custoAprender) || custoAprender < 0)) return false;
    if (typeof item.nome !== "string" || !item.nome.trim() || !ritual || typeof ritual !== "object" || Array.isArray(ritual)) return false;
    try {
      dimensoes(resto);
      return typeof ritual.nome === "string" && ritual.nome.trim() !== ""
        && equipamentos.valido({ ...equipamentos.vazio(), rituais: [ritual] });
    } catch (erro) {
      if (!(erro instanceof Error)) throw erro;
      return false;
    }
  }

  function itemChaoValido(tipo, item) {
    if (tipo === "item") return itemCatalogoValido(item);
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    try {
      if (tipo === "pergaminho") return pergaminhoValido(item);
      if (tipo === "arma" || tipo === "armadura") {
        const grupo = tipo === "arma" ? "armas" : "armaduras";
        dimensoes(item);
        return Boolean(item.nome?.trim() && equipamentos.valido({ ...equipamentos.vazio(), [grupo]: [item] }));
      }
      if (tipo === "mochila" || tipo === "rig") {
        if (item.equipado !== undefined) return false;
        dimensoes({
          ...item,
          largura: item.largura === undefined ? 2 : item.largura,
          altura: item.altura === undefined ? 2 : item.altura
        });
        const modeloValidacao = { ...item, equipado: false, itens: Array.isArray(item.itens) ? item.itens : [] };
        if (!validarContainer(modeloValidacao, tipo)) return false;
        return true;
      }
    } catch (erro) {
      if (!(erro instanceof Error)) throw erro;
    }
    return false;
  }

  function tamanho(entrada) {
    const { largura, altura } = entrada.item;
    return entrada.rotacao ? { largura: altura, altura: largura } : { largura, altura };
  }

  function cabe(container, entrada, ignorar = -1) {
    if (!Number.isSafeInteger(entrada.x) || entrada.x < 0 || !Number.isSafeInteger(entrada.y) || entrada.y < 0) return false;
    const dimensao = tamanho(entrada);
    if (entrada.x + dimensao.largura > container.colunas || entrada.y + dimensao.altura > container.linhas) return false;
    return container.itens.every((outro, indice) => {
      if (indice === ignorar) return true;
      const limite = tamanho(outro);
      return entrada.x >= outro.x + limite.largura || outro.x >= entrada.x + dimensao.largura
        || entrada.y >= outro.y + limite.altura || outro.y >= entrada.y + dimensao.altura;
    });
  }

  function primeiraPosicao(container, entrada, rotacoes = [entrada.rotacao]) {
    for (const rotacao of rotacoes) {
      for (let y = 0; y < container.linhas; y++) {
        for (let x = 0; x < container.colunas; x++) {
          if (cabe(container, { ...entrada, x, y, rotacao })) return { x, y, rotacao };
        }
      }
    }
    throw new Error("Não há espaço livre no contêiner.");
  }

  function permitido(tipoContainer, entrada) {
    return tipoContainer !== "rig" || (entrada.tipo === "item" && categoriasRig.has(entrada.item.categoria));
  }

  function validarContainer(container, tipo) {
    if (container === null) return true;
    if (!container || typeof container !== "object" || Array.isArray(container)
      || typeof container.nome !== "string" || !container.nome.trim()
      || typeof container.descricao !== "string" || !pesoValido(container.peso)
      || !inteiroPositivo(container.colunas) || container.colunas > 20
      || !inteiroPositivo(container.linhas) || container.linhas > 20
      || typeof container.equipado !== "boolean" || !Array.isArray(container.itens)
      || !equipamentos.imagemValida(container.imagem)
      || (tipo === "bolsos" && (container.colunas !== 2 || container.linhas !== 2
        || container.peso !== 0 || !container.equipado))
      || (tipo === "rig" && (typeof container.armaduraEmbutida !== "boolean"
        || !Number.isSafeInteger(container.reducaoDano) || container.reducaoDano < 0
        || (container.categoriaPeso !== undefined && !["leve", "normal", "pesada"].includes(container.categoriaPeso))
        || (container.bonusPericias !== undefined && (!Number.isSafeInteger(container.bonusPericias) || container.bonusPericias < 0))
        || (container.penalidades !== undefined && (!Array.isArray(container.penalidades)
          || !container.penalidades.every((valor) => typeof valor === "string")))))) return false;
    for (let i = 0; i < container.itens.length; i++) {
      const entrada = container.itens[i];
      if (!entrada || typeof entrada !== "object" || !["item", "arma", "armadura", "mochila", "rig", "pergaminho"].includes(entrada.tipo)
        || !entrada.item || typeof entrada.item !== "object" || Array.isArray(entrada.item)
        || typeof entrada.item.nome !== "string" || !entrada.item.nome.trim()
        || (entrada.item.descricao !== undefined && typeof entrada.item.descricao !== "string")
        || (entrada.item.empilhavel !== undefined && typeof entrada.item.empilhavel !== "boolean")
        || !equipamentos.imagemValida(entrada.item.imagem)
        || typeof entrada.rotacao !== "boolean" || !inteiroPositivo(entrada.quantidade)
        || (entrada.quantidade > 1 && entrada.item.empilhavel !== true)
        || !permitido(tipo, entrada)
        || (["mochila", "rig", "pergaminho"].includes(entrada.tipo) && !itemChaoValido(entrada.tipo, entrada.item))) return false;
      try {
        const normalizado = dimensoes(entrada.item);
        if (normalizado.largura !== entrada.item.largura || normalizado.altura !== entrada.item.altura
          || normalizado.peso !== entrada.item.peso || !cabe(container, entrada, i)) return false;
      } catch (erro) {
        if (!(erro instanceof Error)) throw erro;
        return false;
      }
    }
    return true;
  }

  function valido(dados) {
    return dados === undefined || Boolean(dados && typeof dados === "object" && !Array.isArray(dados)
      && validarContainer(dados.mochila, "mochila") && validarContainer(dados.rig, "rig")
      && (dados.bolsos === undefined || (dados.bolsos !== null && validarContainer(dados.bolsos, "bolsos")))
      && (dados.recebimentosChao === undefined || (Array.isArray(dados.recebimentosChao)
        && dados.recebimentosChao.every((id) => typeof id === "string"
          && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
        && new Set(dados.recebimentosChao).size === dados.recebimentosChao.length)));
  }

  // Itens empilháveis iguais (mesmo modelo) somam a quantidade em vez de ocupar outro espaço.
  function indiceEmpilhavel(container, entrada) {
    if (entrada.tipo !== "item" || entrada.item?.empilhavel !== true) return -1;
    const modelo = JSON.stringify(dimensoes(entrada.item));
    return container.itens.findIndex((outro) => outro.tipo === "item" && outro.item.empilhavel === true
      && JSON.stringify(dimensoes(outro.item)) === modelo);
  }

  function empilhar(container, indice, quantidade) {
    return { ...container, itens: container.itens.map((outro, i) => (i === indice ? { ...outro, quantidade: outro.quantidade + quantidade } : outro)) };
  }

  function receberDoChao(dados, entrada, tipoContainer = "mochila", posicao = null) {
    const tipo = entrada?.tipo === undefined ? "item" : entrada.tipo;

    if (!dados || !valido(dados) || !entrada || typeof entrada.id !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entrada.id)
      || !itemChaoValido(tipo, entrada.item)) throw new Error("Os dados do item do chão são inválidos.");

    if ((dados.recebimentosChao || []).includes(entrada.id)) throw new Error("Este item já foi recebido nesta ficha.");

    if (!["mochila", "rig", "bolsos"].includes(tipoContainer)) throw new Error("Contêiner de destino inválido.");
    const container = dados[tipoContainer] || (tipoContainer === "bolsos" ? bolsosVazios() : null);

    if (!container?.equipado) throw new Error(`Equipe ${tipoContainer === "rig" ? "um colete tático" : "uma mochila"} para pegar itens do chão.`);
    const modelo = structuredClone(entrada.item);

    if (tipo === "mochila" || tipo === "rig") {
      if (modelo.largura === undefined) modelo.largura = 2;
      if (modelo.altura === undefined) modelo.altura = 2;
    }

    const quantidadeRecebida = Number.isSafeInteger(entrada.quantidade) && entrada.quantidade > 1 ? entrada.quantidade : 1;
    const item = { tipo, item: dimensoes(modelo), quantidade: quantidadeRecebida, x: 0, y: 0, rotacao: false };
    const existente = indiceEmpilhavel(container, item);
    if (existente >= 0) {
      return { ...dados, [tipoContainer]: empilhar(container, existente, quantidadeRecebida), recebimentosChao: [...(dados.recebimentosChao || []), entrada.id] };
    }

    Object.assign(item, posicao || primeiraPosicao(container, item, [false, true]));
    return {
      ...dados, [tipoContainer]: adicionar(container, tipoContainer, item),
      recebimentosChao: [...(dados.recebimentosChao || []), entrada.id]
    };
  }

  function visivelNoChao(dados, entrada, personagem) {
    return !entrada.retirado || Boolean(personagem && entrada.reservado?.id === personagem.id
      && !(dados.recebimentosChao || []).includes(entrada.id));
  }

  function equiparDoChao(dados, entrada, equipamentosAtivos, permitirTroca = false) {
    if (!dados || !valido(dados) || !equipamentos.valido(equipamentosAtivos)
      || !entrada || !["mochila", "rig"].includes(entrada.tipo)
      || typeof entrada.id !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entrada.id)
      || !itemChaoValido(entrada.tipo, entrada.item)) {
      throw new Error("Os dados do contêiner do chão são inválidos.");
    }
    if ((dados.recebimentosChao || []).includes(entrada.id)) {
      throw new Error("Este item já foi recebido nesta ficha.");
    }
    if (dados[entrada.tipo] && !permitirTroca) {
      throw new Error("Já existe um contêiner configurado; preserve-o antes de equipar outro.");
    }
    const clone = structuredClone(entrada.item);
    delete clone.largura;
    delete clone.altura;
    const container = {
      ...clone,
      equipado: true,
      itens: Array.isArray(clone.itens) ? clone.itens : []
    };
    if (entrada.tipo === "rig" && !equipamentos.compativeisColete(container, equipamentos.selecaoArmadurasLegada(equipamentosAtivos).tronco)) {
      throw new Error("Desequipe a armadura do tronco antes de equipar este colete tático.");
    }
    const resultado = {
      ...dados,
      [entrada.tipo]: container,
      recebimentosChao: [...(dados.recebimentosChao || []), entrada.id]
    };
    carga(resultado, equipamentosAtivos);
    return resultado;
  }

  function adicionar(container, tipoContainer, entrada) {
    if (!["mochila", "rig", "bolsos"].includes(tipoContainer) || !entrada || !entrada.item || typeof entrada.item !== "object"
      || Array.isArray(entrada.item) || !validarContainer(container, tipoContainer) || container === null) {
      throw new Error("O item ou o contêiner é inválido.");
    }
    const candidato = { ...entrada, item: dimensoes(entrada.item) };
    if (!permitido(tipoContainer, candidato)) throw new Error("O colete tático aceita apenas itens de munição, cura, rituais ou utilidade tática.");
    if (!cabe(container, candidato)) throw new Error("Não há espaço livre nessa posição.");
    const novo = { ...container, itens: [...container.itens, candidato] };
    if (!validarContainer(novo, tipoContainer)) throw new Error("O item ou o contêiner é inválido.");
    return novo;
  }

  function mover(container, indice, x, y, rotacao, tipoContainer) {
    if (!["mochila", "rig", "bolsos"].includes(tipoContainer) || !validarContainer(container, tipoContainer) || container === null) {
      throw new Error("O contêiner é inválido.");
    }
    if (!Number.isInteger(indice) || !container.itens[indice]) throw new Error("Item não encontrado.");
    const entrada = { ...container.itens[indice], x, y, rotacao };
    if (!cabe(container, entrada, indice)) throw new Error("Não há espaço livre nessa posição.");
    const itens = container.itens.map((item, posicao) => posicao === indice ? entrada : item);
    const novo = { ...container, itens };
    if (!validarContainer(novo, tipoContainer)) throw new Error("A posição do item é inválida.");
    return novo;
  }

  function transferir(dados, origem, destino, indice) {
    if (!valido(dados) || !["mochila", "bolsos", "rig"].includes(origem)
      || !["mochila", "bolsos", "rig"].includes(destino) || origem === destino) {
      throw new Error("Contêiner de destino inválido.");
    }
    const fonte = dados[origem];
    const alvo = dados[destino];
    if (!fonte?.equipado || !alvo?.equipado) throw new Error("Equipe o contêiner de origem e o de destino para transferir itens.");
    const entrada = fonte.itens[indice];
    if (!Number.isInteger(indice) || !entrada) throw new Error("Item não encontrado.");
    const existente = indiceEmpilhavel(alvo, entrada);
    const origemSem = { ...fonte, itens: fonte.itens.filter((_, i) => i !== indice) };
    if (existente >= 0) return { ...dados, [origem]: origemSem, [destino]: empilhar(alvo, existente, entrada.quantidade) };
    const posicao = primeiraPosicao(alvo, entrada, [entrada.rotacao, !entrada.rotacao]);
    const atualizado = adicionar(alvo, destino, { ...entrada, ...posicao });
    return { ...dados, [origem]: { ...fonte, itens: fonte.itens.filter((_, i) => i !== indice) }, [destino]: atualizado };
  }

  function trocarModelo(container, modelo, tipo) {
    if (!["mochila", "rig"].includes(tipo) || !validarContainer(container, tipo)
      || !modelo || typeof modelo !== "object" || Array.isArray(modelo)) {
      throw new Error("O contêiner ou o modelo é inválido.");
    }
    const novo = { ...modelo, equipado: container ? container.equipado : false, itens: container ? container.itens : [] };
    if (!validarContainer(novo, tipo)) throw new Error("Os itens não cabem nas posições atuais ou o modelo é inválido.");
    return novo;
  }

  function guardarEquipamento(dados, equipamentosAtivos, defesa, tipo, indice) {
    if (!valido(dados) || !equipamentos.valido(equipamentosAtivos)) throw new Error("Ficha inválida.");
    if (!dados.mochila || !dados.mochila.equipado) throw new Error("Equipe uma mochila para guardar equipamentos.");
    const lista = tipo === "arma" ? "armas" : tipo === "armadura" ? "armaduras" : null;
    if (!lista || !Number.isInteger(indice) || !equipamentosAtivos[lista][indice]) throw new Error("Equipamento não encontrado.");
    const item = dimensoes(equipamentosAtivos[lista][indice]);
    const entrada = { tipo, item, quantidade: 1, x: 0, y: 0, rotacao: false };
    const posicao = primeiraPosicao(dados.mochila, entrada, [false, true]);
    const mochila = adicionar(dados.mochila, "mochila", { ...entrada, ...posicao });
    const ativos = tipo === "armadura" ? equipamentos.removerArmadura(equipamentosAtivos, indice)
      : { ...equipamentosAtivos, [lista]: equipamentosAtivos[lista].filter((_, i) => i !== indice) };
    let novaDefesa = defesa;
    if (tipo === "armadura" && Object.values(equipamentos.selecaoArmadurasLegada(equipamentosAtivos)).includes(indice)) {
      const selecao = equipamentos.selecaoArmadurasLegada(ativos);
      novaDefesa = equipamentos.temProtecao(selecao, dados.rig)
        ? String(equipamentos.resumoArmaduras(ativos, selecao, dados.rig).reducaoDano)
        : ativos.defesaSemArmadura;
    }
    const inventario = { ...dados, mochila };
    carga(inventario, ativos);
    return { inventario, equipamentos: ativos, defesa: novaDefesa };
  }

  function equiparDaMochila(dados, equipamentosAtivos, defesa, indice, tipoContainer = "mochila") {
    if (!valido(dados) || !equipamentos.valido(equipamentosAtivos)) throw new Error("Ficha inválida.");
    if (!["mochila", "bolsos"].includes(tipoContainer)) throw new Error("Contêiner inválido.");
    const container = dados[tipoContainer];
    if (!container || !container.equipado) throw new Error("Equipe uma mochila para acessar seus equipamentos.");
    const entrada = container.itens[indice];
    if (!Number.isInteger(indice) || !entrada || !["arma", "armadura"].includes(entrada.tipo)) throw new Error("Equipamento não encontrado.");
    const lista = entrada.tipo === "arma" ? "armas" : "armaduras";
    const selecao = equipamentos.selecaoArmadurasLegada(equipamentosAtivos);
    if (entrada.tipo === "armadura") {
      const slot = equipamentos.slotArmadura(entrada.item);
      if (selecao[slot] !== null) throw new Error("Desequipe a armadura atual desse espaço antes de equipar outra.");
      if (slot === "tronco" && !equipamentos.compativeisColete(dados.rig, 0)) {
        throw new Error("Desequipe o colete com armadura antes de equipar outra armadura no tronco.");
      }
    }
    let ativos = { ...equipamentosAtivos, [lista]: [...equipamentosAtivos[lista], entrada.item] };
    let novaDefesa = defesa;
    if (entrada.tipo === "armadura") {
      if (!equipamentos.temProtecao(selecao, dados.rig)) ativos.defesaSemArmadura = defesa;
      selecao[equipamentos.slotArmadura(entrada.item)] = ativos.armaduras.length - 1;
      ativos = equipamentos.definirSelecao(ativos, selecao);
      if (!equipamentos.valido(ativos)) throw new Error("Os dados do equipamento são inválidos.");
      novaDefesa = String(equipamentos.resumoArmaduras(ativos, selecao, dados.rig).reducaoDano);
    }
    if (!equipamentos.valido(ativos)) throw new Error("Os dados do equipamento são inválidos.");
    const inventario = { ...dados, [tipoContainer]: { ...container, itens: container.itens.filter((_, i) => i !== indice) } };
    carga(inventario, ativos);
    return { inventario, equipamentos: ativos, defesa: novaDefesa };
  }

  function somaDecimal(valores) {
    const partes = valores.map(([numero, quantidade]) => {
      const [coeficiente, expoente = "0"] = numero.toString().toLowerCase().split("e");
      const [inteiro, fracao = ""] = coeficiente.split(".");
      return { unidades: BigInt(inteiro + fracao) * BigInt(quantidade), escala: fracao.length - Number(expoente) };
    });
    const escala = Math.max(0, ...partes.map((parte) => parte.escala));
    const total = partes.reduce((soma, parte) => soma + parte.unidades * (10n ** BigInt(escala - parte.escala)), 0n);
    return { peso: Number(`${total}e-${escala}`), passos: Number(total / (10n * 10n ** BigInt(escala))) };
  }

  function conteudoCarga(itens, multiplicador = 1n) {
    const pesos = [];
    let volume = 0n;
    for (const entrada of itens) {
      const quantidade = multiplicador * BigInt(entrada.quantidade);
      pesos.push([entrada.item.peso, quantidade]);
      volume += multiplicador * BigInt(entrada.item.largura) * BigInt(entrada.item.altura);
      if (["mochila", "rig"].includes(entrada.tipo) && Array.isArray(entrada.item.itens)) {
        const interno = conteudoCarga(entrada.item.itens, quantidade);
        pesos.push(...interno.pesos);
        volume += interno.volume;
      }
    }
    return { pesos, volume };
  }

  function resumoContainer(container, tipo) {
    if (!["mochila", "rig", "bolsos"].includes(tipo) || !container || !validarContainer(container, tipo)) {
      throw new Error("O contêiner é inválido.");
    }
    const peso = somaDecimal([[container.peso, 1], ...conteudoCarga(container.itens).pesos]).peso;
    const ocupadas = container.itens.reduce((total, entrada) => total + entrada.item.largura * entrada.item.altura, 0);
    if (!Number.isFinite(peso) || !Number.isSafeInteger(ocupadas)) throw new Error("A carga do contêiner excede o limite suportado.");
    return { peso, ocupadas, capacidade: container.colunas * container.linhas };
  }

  function carga(dados, equipamentosAtivos) {
    if (!valido(dados)) throw new Error("Inventário inválido.");
    if (dados === undefined) dados = vazio();
    const valores = [];
    for (const container of [dados.mochila, dados.rig, dados.bolsos]) {
      if (!container || !container.equipado) continue;
      valores.push([container.peso, 1]);
      valores.push(...conteudoCarga(container.itens).pesos);
    }
    if (equipamentosAtivos !== undefined) {
      const selecao = equipamentos.selecaoArmadurasLegada(equipamentosAtivos);
      equipamentos.resumoArmaduras(equipamentosAtivos, selecao, dados.rig);
      Object.values(selecao).filter((indice) => indice !== null).forEach((indice) => {
        const item = dimensoes(equipamentosAtivos.armaduras[indice]);
        valores.push([item.peso, 1]);
      });
    }
    const calculo = somaDecimal(valores);
    if (!Number.isFinite(calculo.peso) || !Number.isSafeInteger(calculo.passos)) throw new Error("Peso total fora do limite suportado.");
    const volume = dados.mochila && dados.mochila.equipado ? conteudoCarga(dados.mochila.itens).volume : 0n;
    if (volume > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Volume total fora do limite suportado.");
    const ocupadas = Number(volume);
    return { peso: calculo.peso, passosPeso: Math.max(0, calculo.passos - 1), passosVolume: Math.floor(ocupadas / 5), ocupadas };
  }

  function dadoComPenalidade(lados, nome, dados, equipamentosAtivos) {
    if (!Number.isInteger(lados) || lados < 2 || lados > 20 || lados % 2 !== 0) throw new Error("Dado inválido.");
    if (typeof nome !== "string") throw new Error("Atributo ou perícia inválida.");
    const { passosPeso, passosVolume } = carga(dados, equipamentosAtivos);
    const chave = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const resumo = equipamentosAtivos === undefined ? null
      : equipamentos.resumoArmaduras(equipamentosAtivos, equipamentos.selecaoArmadurasLegada(equipamentosAtivos), dados?.rig);
    const passos = (periciasPeso.has(chave) ? passosPeso : 0) + (periciasVolume.has(chave) ? passosVolume : 0)
      + (periciasArmadura.has(chave) && resumo ? resumo.passosPenalidade : 0);
    return Math.max(4, lados - 2 * passos);
  }

  function bonusArmadura(nome, equipamentosAtivos, rig) {
    const chave = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return periciasArmadura.has(chave)
      ? equipamentos.resumoArmaduras(equipamentosAtivos, equipamentos.selecaoArmadurasLegada(equipamentosAtivos), rig).bonusPericias : 0;
  }

  function prepararParaChao(tipo, item, quantidade = 1) {
    const clone = structuredClone(item);
    if (tipo === "mochila" || tipo === "rig") {
      delete clone.equipado;
      clone.largura = clone.largura || 2;
      clone.altura = clone.altura || 2;
      return { tipo, item: clone };
    }
    return { tipo, item: clone, ...(quantidade > 1 ? { quantidade } : {}) };
  }

  function entradaPergaminho(dados, tipoContainer, indice) {
    if (!valido(dados) || !["mochila", "rig", "bolsos"].includes(tipoContainer)) throw new Error("Contêiner inválido.");
    const entrada = dados[tipoContainer]?.itens?.[indice];
    if (!dados[tipoContainer]?.equipado || entrada?.tipo !== "pergaminho") throw new Error("Pergaminho não encontrado no contêiner equipado.");
    return entrada;
  }

  function semEntrada(dados, tipoContainer, indice) {
    const container = dados[tipoContainer];
    return { ...dados, [tipoContainer]: { ...container, itens: container.itens.filter((_, i) => i !== indice) } };
  }

  // Usar: gasta o pergaminho e devolve o ritual para ser lançado agora.
  function usarPergaminho(dados, tipoContainer, indice) {
    const entrada = entradaPergaminho(dados, tipoContainer, indice);
    return { inventario: semEntrada(dados, tipoContainer, indice), ritual: structuredClone(entrada.item.ritual) };
  }

  // Usar custa o custo normal do ritual; aprender custa 10 vezes, salvo redução vinda da análise do ritual.
  function custoUsarPergaminho(ritual) { return Math.max(0, Number(ritual?.custo) || 0); }
  // Análise abaixo de 12 abala a mente: cada PD de custo de uso do ritual rola 1d12 de dano de sanidade (PD).
  const limiteAnalise = 12;
  function sanidadeAnalise(ritual, totalInspecionar, aleatorio = Math.random) {
    const quantidade = custoUsarPergaminho(ritual);
    if (!Number.isFinite(totalInspecionar)) throw new Error("Total de Inspecionar inválido.");
    if (totalInspecionar >= limiteAnalise || quantidade === 0) return { falhou: totalInspecionar < limiteAnalise, dados: [], dano: 0 };
    const dados = Array.from({ length: quantidade }, () => 1 + Math.floor(aleatorio() * 12));
    return { falhou: true, dados, dano: dados.reduce((soma, valor) => soma + valor, 0) };
  }

  // Custo de aprender vigente: o valor salvo no pergaminho pela última análise, ou o custo cheio.
  function custoAprenderAtual(item) {
    const cheio = custoUsarPergaminho(item.ritual) * 10;
    return Number.isInteger(item.custoAprender) ? Math.min(cheio, item.custoAprender) : cheio;
  }

  // A análise grava o novo custo no pergaminho; novas análises reduzem a partir do valor salvo.
  function analisarPergaminho(dados, tipoContainer, indice, totalInspecionar) {
    const entrada = entradaPergaminho(dados, tipoContainer, indice);
    if (!Number.isFinite(totalInspecionar)) throw new Error("Total de Inspecionar inválido.");
    const piso = custoUsarPergaminho(entrada.item.ritual);
    const custoAprender = Math.max(piso, custoAprenderAtual(entrada.item) - Math.max(0, Math.floor(totalInspecionar)));
    const itens = dados[tipoContainer].itens.map((e, i) => (i === indice ? { ...e, item: { ...e.item, custoAprender } } : e));
    return { inventario: { ...dados, [tipoContainer]: { ...dados[tipoContainer], itens } }, custoAprender };
  }

  // Cada ponto do total da rolagem de Inspecionar (Mente + perícia) tira 1 PD, sem ficar abaixo do custo de uso.
  function custoAprenderPergaminho(ritual, totalInspecionar = 0) {
    const uso = custoUsarPergaminho(ritual);
    if (!Number.isFinite(totalInspecionar)) throw new Error("Total de Inspecionar inválido.");
    return Math.max(uso, uso * 10 - Math.max(0, Math.floor(totalInspecionar)));
  }

  // Aprender: gasta o pergaminho e acrescenta o ritual à ficha, sem repetir um ritual já conhecido.
  function aprenderPergaminho(dados, equipamentosAtivos, tipoContainer, indice) {
    const entrada = entradaPergaminho(dados, tipoContainer, indice);
    const ritual = structuredClone(entrada.item.ritual);
    const conhecidos = equipamentosAtivos?.rituais || [];
    if (conhecidos.some((r) => r.nome === ritual.nome)) throw new Error(`Este personagem já conhece o ritual ${ritual.nome}.`);
    return { inventario: semEntrada(dados, tipoContainer, indice), equipamentos: { ...equipamentosAtivos, rituais: [...conhecidos, ritual] }, ritual };
  }

  function removerContainer(dados, tipo) {
    if (!valido(dados) || !["mochila", "rig"].includes(tipo)) throw new Error("Contêiner inválido.");
    return { ...dados, [tipo]: null };
  }

  function equiparEquipamentoDoChao(dados, entrada, equipamentosAtivos, defesaAtual, permitirTroca = false) {
    if (!dados || !valido(dados) || !equipamentos.valido(equipamentosAtivos)
      || !entrada || !["arma", "armadura"].includes(entrada.tipo)
      || typeof entrada.id !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entrada.id)
      || !itemChaoValido(entrada.tipo, entrada.item)) {
      throw new Error("Os dados do equipamento do chão são inválidos.");
    }
    if ((dados.recebimentosChao || []).includes(entrada.id)) {
      throw new Error("Este item já foi recebido nesta ficha.");
    }

    let ativos = structuredClone(equipamentosAtivos);
    let novaDefesa = defesaAtual;
    let pecaAntiga = null;

    if (entrada.tipo === "armadura") {
      const slot = equipamentos.slotArmadura(entrada.item);
      if (slot === "tronco" && !equipamentos.compativeisColete(dados.rig, 0)) {
        throw new Error("Desequipe o colete tático com armadura antes de equipar uma peça no tronco.");
      }

      const selecao = equipamentos.selecaoArmadurasLegada(ativos);
      const indiceAntigo = selecao[slot];

      if (indiceAntigo !== null) {
        if (!permitirTroca) {
          throw new Error("Já existe uma armadura equipada nesse espaço.");
        }
        pecaAntiga = structuredClone(ativos.armaduras[indiceAntigo]);
        ativos = equipamentos.removerArmadura(ativos, indiceAntigo);
      }

      const selecaoAtualizada = equipamentos.selecaoArmadurasLegada(ativos);
      if (!equipamentos.temProtecao(selecaoAtualizada, dados.rig)) {
        ativos.defesaSemArmadura = defesaAtual;
      }

      ativos.armaduras.push(dimensoes(structuredClone(entrada.item)));
      selecaoAtualizada[slot] = ativos.armaduras.length - 1;
      ativos = equipamentos.definirSelecao(ativos, selecaoAtualizada);
      novaDefesa = String(equipamentos.resumoArmaduras(ativos, selecaoAtualizada, dados.rig).reducaoDano);
    } else {
      ativos.armas.push(dimensoes(structuredClone(entrada.item)));
    }

    if (!equipamentos.valido(ativos)) {
      throw new Error("Os dados do equipamento são inválidos.");
    }

    const inventario = {
      ...dados,
      recebimentosChao: [...(dados.recebimentosChao || []), entrada.id]
    };
    carga(inventario, ativos);

    return { inventario, equipamentos: ativos, defesa: novaDefesa, pecaAntiga };
  }

  return {
    vazio, bolsosVazios, dimensoes, itemCatalogoValido, itemChaoValido, cabe, primeiraPosicao, permitido, valido, adicionar, mover, transferir, trocarModelo, resumoContainer,
    guardarEquipamento, equiparDaMochila, receberDoChao, equiparDoChao, visivelNoChao, carga, dadoComPenalidade, bonusArmadura,
    prepararParaChao, removerContainer, equiparEquipamentoDoChao, usarPergaminho, aprenderPergaminho, pergaminhoValido, custoUsarPergaminho, custoAprenderPergaminho, custoAprenderAtual, analisarPergaminho, sanidadeAnalise, limiteAnalise,
  };
})(typeof module !== "undefined" && module.exports ? require("./equipamentos-ficha.js") : equipamentosFicha);

if (typeof module !== "undefined" && module.exports) module.exports = inventarioFicha;
