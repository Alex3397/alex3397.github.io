const equipamentosFicha = (() => {
  class ErroDadosDano extends Error {}
  const camposComuns = ["nome", "bonus", "efeito", "dano", "rodadas"];
  const campos = { armas: camposComuns, rituais: camposComuns, armaduras: camposComuns };
  const diretorios = { armas: "Armas", rituais: "Rituais", habilidades: "Habilidades", armaduras: "Armaduras", itens: "Itens", mochilas: "Mochilas", rigs: "Rigs" };
  const chaveCacheCatalogo = (tipo) => `catalogo-local-${tipo === "rituais" ? "v3" : "v2"}:${tipo}`;
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos";
  const arquivosBrutos = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/equipamentos";
  const origensCatalogo = new WeakMap();
  const slotsArmadura = ["cabeca", "tronco", "pernas"];
  const condicoes = [["", "Nenhuma"],
    ["lento", "Lento (metade do movimento)"],
    ["imobilizado", "Imobilizado (sem movimento)"],
    ["atordoado", "Atordoado (perde o turno)"],
    ["cego", "Cego (alcance máximo 1)"],
    ["silenciado", "Silenciado (sem habilidades e rituais)"],
    ["desarmado", "Desarmado (sem armas)"],
    ["amedrontado", "Amedrontado (dado de medo d20)"],
    ["enfraquecido", "Enfraquecido (−2 no dano)"],
    ["derrubado", "Derrubado (metade do movimento, alcance 1)"],
    ["vulneravel", "Vulnerável (ignora a armadura)"],
    ["sangrando", "Sangrando (−2 PV por turno)"],
    ["em chamas", "Em chamas (−3 PV por turno)"],
    ["envenenado", "Envenenado (−2 PV por turno)"],
    ["abalado", "Abalado (−1 nos testes)"],
    ["alquebrado", "Alquebrado (−2 nos testes, −1 no dano)"],
    ["apavorado", "Apavorado (dado de medo e metade do movimento)"],
    ["debilitado", "Debilitado (−2 nos testes e no dano)"],
    ["fatigado", "Fatigado (metade do movimento, −1 nos testes)"],
    ["exausto", "Exausto (metade do movimento, −2 nos testes e no dano)"],
    ["paralisado", "Paralisado (perde o turno, sem armadura)"],
    ["inconsciente", "Inconsciente (perde o turno, sem armadura)"],
    ["indefeso", "Indefeso (sem armadura, −2 nos testes)"],
    ["petrificado", "Petrificado (perde o turno, +3 de armadura)"],
    ["confuso", "Confuso (−2 nos testes, alvo aleatório)"],
    ["fascinado", "Fascinado (não age contra ninguém)"],
    ["enjoado", "Enjoado (−1 nos testes e no dano)"],
    ["doente", "Doente (−1 PV por turno, −1 nos testes)"],
    ["ofuscado", "Ofuscado (−2 nos testes)"],
    ["surdo", "Surdo (não ouve conversas)"],
    ["emaranhado", "Emaranhado (metade do movimento, −2 nos testes)"],
    ["agarrado", "Agarrado (sem movimento, −2 nos testes)"],
    ["desprevenido", "Desprevenido (−2 de armadura)"],
    ["regenerando", "Regenerando (+2 PV por turno)"],
    ["regeneracao de determinacao", "Regeneração de Determinação (+2 PD por turno)"],
    ["protegido", "Protegido (+2 de armadura)"],
    ["inspirado", "Inspirado (+2 nos testes)"],
    ["acelerado", "Acelerado (+2 de movimento)"],
    ["fortalecido", "Fortalecido (+2 no dano)"]];
  const atributosResistencia = [["fisico", "Físico"], ["mente", "Mente"], ["emocao", "Emoção"]];
  if (typeof regrasCatalogo !== "undefined") {
    const padroes = structuredClone(condicoes);
    regrasCatalogo.assinar((regras) => {
      const opcoes = structuredClone(padroes);
      for (const regra of regras.filter((r) => r.tipo === "condicao")) {
        const indice = opcoes.findIndex(([valor]) => valor === regra.chave);
        const opcao = [regra.chave, regra.nome];
        if (indice < 0) opcoes.push(opcao); else opcoes[indice] = opcao;
      }
      condicoes.splice(0, condicoes.length, ...opcoes);
    });
  }
  const periciasResistencia = [["acrobacia", "Acrobacia"], ["animais", "Animais"], ["aptidao", "Aptidão"], ["atletismo", "Atletismo"],
    ["bruxaria", "Bruxaria"], ["carisma", "Carisma"], ["crime", "Crime"], ["disciplina", "Disciplina"], ["enganacao", "Enganação"],
    ["furtividade", "Furtividade"], ["inspecionar", "Inspecionar"], ["intimidar", "Intimidar"], ["intuicao", "Intuição"], ["luta", "Luta"],
    ["medicina", "Medicina"], ["oficio", "Ofício"], ["percepcao", "Percepção"], ["pontaria", "Pontaria"],
    ["sobrevivencia", "Sobrevivência"], ["vigor", "Vigor"]];
  const dadosPermitidos = ["d4", "d6", "d8", "d10", "d12", "d20"];
  const efeitoVazio = () => ({
    danoVida: "", danoSanidade: "", cura: "", curaSanidade: "", area: 1, natureza: "", condicao: "", duracao: 0, remove: [],
    negar: { atributo: "", pericia: "", dificuldade: 0 }, resistir: { atributo: "", pericia: "", dificuldade: 0 }
  });
  const testeValido = (teste) => teste && typeof teste === "object" && !Array.isArray(teste)
    && atributosResistencia.some(([valor]) => valor === teste.atributo || teste.atributo === "")
    && periciasResistencia.some(([valor]) => valor === teste.pericia || teste.pericia === "")
    && Number.isSafeInteger(teste.dificuldade) && teste.dificuldade >= 0 && teste.dificuldade <= 100;
  const efeitoValido = (efeito) => {
    if (efeito === undefined) return true;
    if (!efeito || typeof efeito !== "object" || Array.isArray(efeito)) return false;
    const expressaoValida = (valor) => typeof valor === "string"
      && (valor === "" || /^(?:[1-9]\d?)d(?:4|6|8|10|12|20)$/.test(valor));
    return ["danoVida", "danoSanidade", "cura", "curaSanidade"].every((campo) => expressaoValida(efeito[campo]))
      && Number.isSafeInteger(efeito.area) && efeito.area >= 1 && efeito.area <= 20
      && (efeito.natureza === undefined || ["", "calor", "luz", "calorELuz"].includes(efeito.natureza))
      && (efeito.condicao === "" || condicoes.some(([valor]) => valor === efeito.condicao))
      && Number.isSafeInteger(efeito.duracao) && efeito.duracao >= 0 && efeito.duracao <= 100
      && Array.isArray(efeito.remove) && efeito.remove.every((valor) => condicoes.some(([chave]) => chave === valor && chave !== ""))
      && testeValido(efeito.negar) && testeValido(efeito.resistir);
  };

  function imagemValida(imagem) {
    if (imagem === undefined) return true;
    if (typeof imagem !== "string") return false;
    if (/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=\r\n]+$/i.test(imagem)) return true;
    return /^imagens\/(?:armadura|mochilas|armas|itens)\/(?:[\p{L}\p{N} _().-]+\/)*[\p{L}\p{N} _().-]+\.(?:png|jpe?g|webp|gif)$/iu.test(imagem)
      && !imagem.split("/").some((parte) => parte === "." || parte === "..");
  }

  function vazio() {
    return { armas: [], rituais: [], armaduras: [], armaduraEquipada: null, defesaSemArmadura: "" };
  }

  function compativeisColete(colete, armaduraEquipada) {
    return !(colete?.equipado && colete.armaduraEmbutida && armaduraEquipada != null);
  }

  function transicaoColete(anterior, novo, armaduraEquipada, defesa, defesaSemArmadura) {
    if (!compativeisColete(novo, armaduraEquipada)) {
      throw new Error("Desequipe a armadura antes de equipar este colete tático.");
    }
    const protegia = Boolean(anterior?.equipado && anterior.armaduraEmbutida);
    const protege = Boolean(novo?.equipado && novo.armaduraEmbutida);
    const base = !protegia && protege ? defesa : defesaSemArmadura;
    return { defesaSemArmadura: base, defesa: protege ? String(novo.reducaoDano) : protegia ? base : defesa };
  }

  function slotArmadura(item) {
    return item.slot === undefined ? "tronco" : item.slot;
  }

  function selecaoArmadurasLegada(dados) {
    if (!valido(dados) || dados === undefined) throw new Error("Os equipamentos da ficha são inválidos.");
    return dados.armadurasEquipadas
      ? { ...dados.armadurasEquipadas }
      : { cabeca: null, tronco: dados.armaduraEquipada, pernas: null };
  }

  function definirSelecao(dados, selecao) {
    return { ...dados, armaduraEquipada: selecao.tronco, armadurasEquipadas: { ...selecao } };
  }

  function removerArmadura(dados, indice) {
    const selecao = selecaoArmadurasLegada(dados);
    for (const slot of slotsArmadura) {
      if (selecao[slot] === indice) selecao[slot] = null;
      else if (selecao[slot] !== null && selecao[slot] > indice) selecao[slot]--;
    }
    return definirSelecao({ ...dados, armaduras: dados.armaduras.filter((_, i) => i !== indice) }, selecao);
  }

  function temProtecao(selecao, colete) {
    return slotsArmadura.some((slot) => selecao[slot] !== null)
      || Boolean(colete?.equipado && colete.armaduraEmbutida);
  }

  function resumoArmaduras(dados, selecao, colete = null) {
    if (!valido(dados) || dados === undefined || !selecao || typeof selecao !== "object"
      || Array.isArray(selecao) || Object.keys(selecao).length !== slotsArmadura.length) {
      throw new Error("A seleção de armaduras é inválida.");
    }
    let reducaoDano = 0;
    let bonusPericias = 0;
    let passosPenalidade = 0;
    let pesoPecas = 0;
    for (const slot of slotsArmadura) {
      const indice = selecao[slot];
      if (indice === null) continue;
      if (!Number.isInteger(indice) || indice < 0 || !dados.armaduras[indice]
        || slotArmadura(dados.armaduras[indice]) !== slot) {
        throw new Error("A peça selecionada não corresponde ao espaço de armadura.");
      }
      const item = dados.armaduras[indice];
      const rd = item.reducaoDano === undefined ? Number(item.bonus) : item.reducaoDano;
      const peso = item.peso === undefined ? 1 : item.peso;
      if (!Number.isSafeInteger(rd) || rd < 0 || typeof peso !== "number" || !Number.isFinite(peso) || peso < 0) {
        throw new Error("A redução de dano ou o peso da peça é inválido.");
      }
      reducaoDano += rd;
      pesoPecas += peso;
      if (item.categoriaPeso === "leve") bonusPericias += item.bonusPericias || 0;
      if (item.categoriaPeso === "pesada") passosPenalidade += 1;
    }
    if (colete?.equipado && colete.armaduraEmbutida) {
      if (selecao.tronco !== null) throw new Error("O colete blindado ocupa o espaço de tronco.");
      if (!Number.isSafeInteger(colete.reducaoDano) || colete.reducaoDano < 0) {
        throw new Error("A redução de dano do colete é inválida.");
      }
      reducaoDano += colete.reducaoDano;
      if (colete.categoriaPeso === "leve") bonusPericias += colete.bonusPericias || 0;
      if (colete.categoriaPeso === "pesada") passosPenalidade += 1;
    }
    if (!Number.isSafeInteger(reducaoDano) || !Number.isSafeInteger(bonusPericias) || !Number.isFinite(pesoPecas)) {
      throw new Error("Os atributos das armaduras excedem o limite suportado.");
    }
    return { reducaoDano, bonusPericias, passosPenalidade, pesoPecas };
  }

  function novoFormato(tipo, item) {
    // Distingue itens do catálogo atual dos formatos antigos ainda presentes em fichas salvas.
    return tipo === "armas" ? typeof item.dano === "object" && item.dano !== null
      : tipo === "armaduras" ? item.reducaoDano !== undefined
      : item.isDano !== undefined || item.isCura !== undefined || item.quantidadeDadosDano !== undefined;
  }

  // Converte alcances antigos em texto (Curto, Médio...) para casas; sem equivalente devolve "".
  function alcanceEmCasas(valor) {
    if (typeof valor === "number") return valor;
    const t = String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/^\d+$/.test(t)) return Math.min(100, Number(t));
    if (/corpo|toque|adjacente/.test(t)) return 1;
    if (/pessoal|si mesmo/.test(t)) return 0;
    const nome = ["curto", "medio", "longo"].find((n) => t.includes(n));
    return nome ? { curto: 4, medio: 8, longo: 12 }[nome] : "";
  }

  function valido(dados) {
    if (dados === undefined) return true;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) return false;
    const numero = (valor, inteiro = false) => valor === undefined
      || (typeof valor === "number" && Number.isFinite(valor) && valor >= 0 && (!inteiro || Number.isSafeInteger(valor)));
    const texto = (valor) => valor === undefined || typeof valor === "string";
    const lista = (valor) => valor === undefined || (Array.isArray(valor) && valor.every((entrada) => typeof entrada === "string"));
    function formatoPublico(tipo, item) {
      if (!["categoria", "pericia", "duracao", "tipoDados", "tipoDadosCura"].every((campo) => texto(item[campo]))) return false;
      // Alcance: texto (Curto, Médio...) ou número de casas de 0 a 100.
      if (!texto(item.alcance) && !(Number.isSafeInteger(item.alcance) && item.alcance >= 0 && item.alcance <= 100)) return false;
      if (!["peso", "porcentagemRouboVida"].every((campo) => numero(item[campo]))) return false;
      if (!["reducaoDano", "custo", "quantidadeDadosDano", "quantidadeDadosCura", "bonusArmadura", "bonusDano", "bonusCura"]
        .every((campo) => numero(item[campo], true))) return false;
      if (!["propriedades", "caracteristicas", "penalidades", "condicoesPassivas", "imunidades"].every((campo) => lista(item[campo]))) return false;
      if (["condicoesPassivas", "imunidades"].some((campo) => (item[campo] || []).some((c) => !condicoes.some(([valor]) => valor && valor === c)))) return false;
      if (!["isDano", "isCura", "equipada", "persistente", "ativo"].every((campo) => item[campo] === undefined || typeof item[campo] === "boolean")) return false;
      if (item.tipoCusto !== undefined && !["", "ativo", "passivo"].includes(item.tipoCusto)) return false;
      if (item.riscoCusto !== undefined && !["nenhum", "moderado", "alto"].includes(item.riscoCusto)) return false;
      if (item.tempoAtivacao !== undefined && !(Number.isSafeInteger(item.tempoAtivacao) && item.tempoAtivacao >= 0 && item.tempoAtivacao <= 20)) return false;
      if (!efeitoValido(item.efeitos)) return false;
      if (item.tipoDados !== undefined && item.tipoDados !== "" && !dadosPermitidos.includes(item.tipoDados)) return false;
      if (item.tipoDadosCura !== undefined && item.tipoDadosCura !== "" && !dadosPermitidos.includes(item.tipoDadosCura)) return false;
      if (tipo === "armas" && item.dano && typeof item.dano === "object"
        && (!texto(item.dano.dados) || !texto(item.dano.tipo) || !numero(item.dano.bonus, true))) return false;
      if (item.condicao !== undefined && !condicoes.some(([valor]) => valor === item.condicao)) return false;
      if (item.duracaoRodadas !== undefined && !(Number.isSafeInteger(item.duracaoRodadas) && item.duracaoRodadas >= 0 && item.duracaoRodadas <= 100)) return false;
      if (item.resistencia && typeof item.resistencia === "object"
        && (!["teste", "atributo", "pericia"].every((campo) => texto(item.resistencia[campo])) || !numero(item.resistencia.dificuldade, true))) return false;
      if (tipo === "rituais") {
        if (!["bonusPericia", "bonusAtributo"].every((campo) => item[campo] === undefined
          || (item[campo] && typeof item[campo] === "object" && !Array.isArray(item[campo])
            && texto(item[campo].nome) && numero(item[campo].bonus, true)))) return false;
      }
      return true;
    }
    if (!Object.entries(campos).every(([tipo, nomes]) => Array.isArray(dados[tipo])
      && dados[tipo].every((item) => item && typeof item === "object" && !Array.isArray(item)
        && typeof item.nome === "string" && imagemValida(item.imagem)
        && (tipo !== "armaduras" || ((item.slot === undefined || slotsArmadura.includes(item.slot))
          && (item.categoriaPeso === undefined || ["leve", "normal", "pesada"].includes(item.categoriaPeso))
          && numero(item.bonusPericias, true)))
        && (!(novoFormato(tipo, item) || tipo === "rituais") || formatoPublico(tipo, item))
        && (item.bonus !== undefined
          || (tipo === "armas" && item.dano && typeof item.dano === "object")
          || (tipo === "armaduras" && item.reducaoDano !== undefined)
          || (tipo === "rituais" && (item.isDano !== undefined || item.isCura !== undefined || item.quantidadeDadosDano !== undefined)))
        && (item.bonus === undefined || (typeof item.bonus === "string" && item.bonus.trim() !== ""
          && Number.isSafeInteger(Number(item.bonus)) && Number(item.bonus) >= 0))
        && (item.dano === undefined || typeof item.dano === "string"
          || (tipo === "armas" && item.dano && typeof item.dano === "object" && !Array.isArray(item.dano)))
        && (item.resistencia === undefined || item.resistencia === null || typeof item.resistencia === "string"
          || ((tipo === "rituais" || tipo === "armas") && typeof item.resistencia === "object" && !Array.isArray(item.resistencia)))
        && (item.tipoEfeito === undefined || ["dano", "cura", "ambos", "nenhum", "somente-dano", "somente-cura"].includes(item.tipoEfeito))
        && [...nomes.filter((nome) => !["nome", "bonus", "dano", "resistencia"].includes(nome)), "descricao", "cura"]
          .every((nome) => item[nome] === undefined || typeof item[nome] === "string")))) return false;
    if (typeof dados.defesaSemArmadura !== "string"
      || (dados.defesaSemArmadura !== "" && !Number.isFinite(Number(dados.defesaSemArmadura)))) return false;
    if (!(dados.armaduraEquipada === null || (Number.isInteger(dados.armaduraEquipada)
      && dados.armaduraEquipada >= 0 && dados.armaduraEquipada < dados.armaduras.length))) return false;
    if (dados.armadurasEquipadas === undefined) return true;
    const selecao = dados.armadurasEquipadas;
    return Boolean(selecao && typeof selecao === "object" && !Array.isArray(selecao)
      && Object.keys(selecao).length === slotsArmadura.length && selecao.tronco === dados.armaduraEquipada
      && slotsArmadura.every((slot) => selecao[slot] === null || (Number.isInteger(selecao[slot])
        && selecao[slot] >= 0 && dados.armaduras[selecao[slot]]
        && slotArmadura(dados.armaduras[selecao[slot]]) === slot)));
  }

  function interpretarDano(expressao) {
    if (typeof expressao !== "string") throw new ErroDadosDano("Os dados de dano devem ser informados como texto.");
    if (!expressao.trim()) return [];

    // Limita quantidade e lados antes da rolagem para impedir entradas inválidas ou excessivas.
    const partes = expressao.split("+");
    const grupos = partes.map((parte) => {
      const resultado = /^\s*(\d*)d(\d+)\s*$/i.exec(parte);
      if (!resultado) throw new ErroDadosDano("Use dados no formato 2d6 ou 2d6 + 1d8.");
      const quantidade = resultado[1] === "" ? 1 : Number(resultado[1]);
      const lados = Number(resultado[2]);
      if (!Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade > 100
          || !Number.isSafeInteger(lados) || lados < 2 || lados > 1000) {
        throw new ErroDadosDano("Use de 1 a 100 dados, com 2 a 1000 lados cada.");
      }
      return { quantidade, lados };
    });
    if (grupos.reduce((total, grupo) => total + grupo.quantidade, 0) > 100) {
      throw new ErroDadosDano("Use no máximo 100 dados de dano por equipamento.");
    }

    return grupos;
  }

  function rolarDano(expressao, aleatorio = Math.random) {
    const dados = interpretarDano(expressao).flatMap(({ quantidade, lados }) =>
      Array.from({ length: quantidade }, () => ({ lados, valor: Math.floor(aleatorio() * lados) + 1 })));
    return { dados, total: dados.reduce((soma, dado) => soma + dado.valor, 0) };
  }

  function resumirDados(expressao) {
    if (typeof expressao !== "string" || !expressao.trim()) return expressao;
    try {
      const grupos = new Map();
      interpretarDano(expressao).forEach(({ quantidade, lados }) => {
        grupos.set(lados, (grupos.get(lados) || 0) + quantidade);
      });
      return [...grupos].sort(([a], [b]) => a - b).map(([lados, quantidade]) => `${quantidade}d${lados}`).join(" + ");
    } catch (erro) {
      if (!(erro instanceof ErroDadosDano)) throw erro;
      return expressao;
    }
  }

  function unificarDados(item) {
    return structuredClone(item);
  }

  function dadosCombinadosLegados(item) {
    const dano = item.dano === undefined ? "" : item.dano;
    if (typeof dano !== "string" || (item.cura !== undefined && typeof item.cura !== "string")) {
      throw new ErroDadosDano("Os dados de dano e cura devem ser informados como texto.");
    }
    return item.cura && item.cura.trim()
      ? [dano, item.cura].filter((valor) => valor && valor.trim()).join(" + ")
      : dano;
  }

  function efeitosRitualLegado(item) {
    const dano = typeof item.dano === "string" ? item.dano : "";
    const curaSeparada = typeof item.cura === "string" ? item.cura : "";
    const curaAntiga = item.tipoEfeito === "cura" && !curaSeparada;
    const temDano = !curaAntiga && !["somente-cura", "nenhum"].includes(item.tipoEfeito);
    const temCura = !["somente-dano", "nenhum"].includes(item.tipoEfeito)
      && (curaAntiga || item.tipoEfeito === "cura" || item.tipoEfeito === "somente-cura"
        || item.tipoEfeito === "ambos" || Boolean(curaSeparada));
    return { dano: temDano ? dano : "", cura: temCura ? (curaAntiga ? dano : curaSeparada) : "", temDano, temCura };
  }

  function dadosRolagem(item, tipo) {
    // Converte os formatos atuais e legados para uma única representação de dano, cura e bônus.
    const numero = (valor) => {
      if (valor === undefined || valor === null || valor === "") return 0;
      const n = Number(valor);
      if (!Number.isSafeInteger(n) || n < 0) throw new ErroDadosDano("Bônus ou quantidade inválida.");
      return n;
    };
    const expressao = (ativo, quantidade, lados) => {
      const n = numero(quantidade);
      if (!ativo || !n) return "";
      return `${n}${lados || ""}`;
    };
    if (tipo === "Ritual" && (item.isDano !== undefined || item.isCura !== undefined)) {
      return { dano: expressao(item.isDano, item.quantidadeDadosDano, item.tipoDados),
        cura: expressao(item.isCura, item.quantidadeDadosCura, item.tipoDadosCura || item.tipoDados),
        bonusAtaque: 0, bonusDano: item.isDano ? numero(item.bonusDano) : 0,
        bonusCura: item.isCura ? numero(item.bonusCura) : 0,
        temDano: Boolean(item.isDano), temCura: Boolean(item.isCura) };
    }
    if (tipo === "Arma" && item.dano && typeof item.dano === "object") {
      const cura = expressao(true, item.quantidadeDadosCura, item.tipoDadosCura);
      return { dano: item.dano.dados || "", cura, bonusAtaque: 0,
        bonusDano: numero(item.dano.bonus), bonusCura: cura ? numero(item.bonusCura) : 0, temDano: true, temCura: Boolean(cura) };
    }
    if (tipo === "Arma") {
      return { dano: dadosCombinadosLegados(item), cura: "", bonusAtaque: numero(item.bonus),
        bonusDano: 0, bonusCura: 0, temDano: true, temCura: false };
    }
    const efeitos = efeitosRitualLegado(item);
    return { dano: efeitos.dano, cura: efeitos.cura, bonusAtaque: numero(item.bonus),
      bonusDano: efeitos.temDano ? numero(item.bonusDano) : 0,
      bonusCura: efeitos.temCura ? numero(item.bonusCura) : 0, temDano: efeitos.temDano, temCura: efeitos.temCura };
  }

  function detalhesInformativos(item) {
    const linhas = [];
    function incluir(rotulo, valor) {
      if (valor !== undefined && valor !== null && valor !== "") linhas.push([rotulo, String(valor)]);
    }
    incluir("Descrição", item.descricao);
    incluir("Categoria", item.categoria);
    incluir("Perícia", item.pericia);
    incluir("Alcance", typeof item.alcance === "number" ? `${item.alcance} casa(s)` : item.alcance);
    if (item.dano && typeof item.dano === "object") incluir("Tipo de dano", item.dano.tipo);
    if (Array.isArray(item.propriedades) && item.propriedades.length) incluir("Propriedades", item.propriedades.join(", "));
    if (item.porcentagemRouboVida) incluir("Roubo de vida", `${item.porcentagemRouboVida}%`);
    incluir("Custo", item.custo);
    if (item.resistencia && typeof item.resistencia === "object") {
      const { teste, atributo, pericia, dificuldade } = item.resistencia;
      const nome = (lista, chave) => (lista.find(([c]) => c === chave) || [])[1] || chave;
      const testes = [atributo ? nome(atributosResistencia, atributo) : "", pericia ? nome(periciasResistencia, pericia) : teste].filter(Boolean).join(" + ");
      incluir("Resistência", [testes, dificuldade === undefined ? "" : `dificuldade ${dificuldade}`].filter(Boolean).join(" · "));
    } else incluir("Resistência", item.resistencia);
    incluir("Efeito", item.efeito);
    incluir("Duração", item.duracao);
    if (item.duracaoRodadas) incluir("Duração do efeito", `${item.duracaoRodadas} rodada(s)`);
    if (item.persistente === true) incluir("Persistente", `${item.ativo === true ? "Ativo" : "Inativo"} (manter custa ${item.custo || 0} PD)`);
    incluir("Rodadas", item.rodadas);
    if (item.bonusArmadura) incluir("Bônus de armadura", item.bonusArmadura);
    for (const [campo, rotulo] of [["bonusPericia", "Bônus de perícia"], ["bonusAtributo", "Bônus de atributo"]]) {
      const bonus = item[campo];
      if (bonus && (bonus.nome || bonus.bonus)) incluir(rotulo, [bonus.nome, `+${bonus.bonus || 0}`].filter(Boolean).join(" "));
    }
    return linhas;
  }

  // Só rituais persistentes marcados como ativos contribuem com bônus fora da própria rolagem de lançamento.
  function ritualAtivo(item) {
    return Boolean(item) && item.persistente === true && item.ativo === true;
  }

  function bonusArmaduraRituais(rituais) {
    return rituais.filter(ritualAtivo).reduce((soma, item) => {
      const bonus = Number(item.bonusArmadura);
      return Number.isSafeInteger(bonus) && bonus > 0 ? soma + bonus : soma;
    }, 0);
  }

  function bonusTeste(item, dados) {
    const normalizar = (valor) => String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    return ["bonusPericia", "bonusAtributo"].flatMap((campo) => {
      const bonus = item[campo];
      if (!bonus || !bonus.nome) return [];
      const valor = bonus.bonus === undefined ? 0 : Number(bonus.bonus);
      if (!Number.isSafeInteger(valor) || valor < 0) throw new ErroDadosDano("Bônus de perícia ou atributo inválido.");
      const nomes = bonus.nome.split(/\s+ou\s+/i).map(normalizar);
      const dado = dados.find((entrada) => nomes.includes(normalizar(entrada.nome)));
      return dado ? [{ nome: `${item.nome || "Ritual"} (${dado.nome})`, valor }] : [];
    });
  }

  function resumoEquipamento(tipo, item) {
    const linhas = [];
    const incluir = (rotulo, valor) => linhas.push([rotulo, valor === undefined || valor === null || valor === "" ? "—" : String(valor)]);
    if (tipo === "armas") {
      const dano = item.dano && typeof item.dano === "object" ? item.dano : null;
      incluir("Perícia", item.pericia);
      incluir("Dados de dano", resumirDados(dano ? dano.dados : item.dano));
      incluir("Bônus de dano", dano ? dano.bonus : undefined);
    } else if (tipo === "armaduras") {
      incluir("Redução de dano", item.reducaoDano === undefined ? item.bonus : item.reducaoDano);
      incluir("Penalidades", Array.isArray(item.penalidades) && item.penalidades.length ? item.penalidades.join(", ") : "Nenhuma");
      if (item.categoriaPeso === "leve") incluir("Bônus de perícias", `+${item.bonusPericias || 0} (Furtividade, Atletismo, Acrobacia e Vigor)`);
      if (item.categoriaPeso === "pesada") incluir("Penalidade de armadura", "-1 passo (Furtividade, Atletismo, Acrobacia e Vigor)");
    } else {
      incluir("Custo", item.custo);
        if (novoFormato(tipo, item)) {
        const dados = (ativo, quantidade, lados) => ativo && quantidade ? `${quantidade}${lados || " (tipo não informado)"}` : "—";
        incluir("Dados de dano", dados(item.isDano, item.quantidadeDadosDano, item.tipoDados));
        incluir("Bônus de dano", item.isDano ? item.bonusDano : undefined);
        incluir("Dados de cura", dados(item.isCura, item.quantidadeDadosCura, item.tipoDadosCura || item.tipoDados));
        incluir("Bônus de cura", item.isCura ? item.bonusCura : undefined);
      } else {
        const dados = efeitosRitualLegado(item);
        incluir("Dados de dano", resumirDados(dados.dano));
        incluir("Bônus de dano", item.bonusDano);
        incluir("Dados de cura", resumirDados(dados.cura));
        incluir("Bônus de cura", item.bonusCura);
      }
      const resistencia = item.resistencia;
      incluir("Teste de resistência", resistencia && typeof resistencia === "object" ? resistencia.teste : resistencia);
      incluir("Dificuldade", resistencia && typeof resistencia === "object" ? resistencia.dificuldade : undefined);
    }
    for (const [rotulo, valor] of detalhesInformativos(item)) {
      if (["Bônus de armadura", "Bônus de perícia", "Bônus de atributo"].includes(rotulo)) incluir(rotulo, valor);
    }
    return linhas;
  }

  async function carregarCatalogo(tipo, buscar = fetch, validarItem, {
    atualizar = false,
    armazenamento = typeof armazenamentoFichas === "undefined" ? null : armazenamentoFichas
  } = {}) {
    if (!diretorios[tipo]) throw new Error("Tipo de catálogo desconhecido.");
    if (!campos[tipo] && typeof validarItem !== "function") throw new Error("O catálogo precisa de um validador.");
    const carregar = () => carregarCatalogoDesbloqueado(tipo, buscar, validarItem, atualizar, armazenamento);
    if (armazenamento && typeof navigator !== "undefined" && navigator.locks?.request) {
      return navigator.locks.request(`catalogo-fichas:${tipo}`, carregar);
    }
    return carregar();
  }

  async function carregarCatalogoDesbloqueado(tipo, buscar, validarItem, atualizar, armazenamento) {
    const chaveCache = chaveCacheCatalogo(tipo);
    const cache = armazenamento && !atualizar ? await armazenamento.ler(chaveCache) : null;
    if (cache) {
      if (cache.versao !== 1 || !Array.isArray(cache.itens)) throw new Error("O catálogo local está inválido; atualize esta categoria.");
      return cache.itens.map((entrada) => {
        if (!entrada || typeof entrada !== "object") throw new Error("Um item do catálogo local está inválido; atualize esta categoria.");
        const { caminho, item } = entrada;
        const pastas = tipo === "rituais" ? ["Rituais", "Habilidades"] : [diretorios[tipo]];
        if (typeof caminho !== "string" || !pastas.some((pasta) => caminho.startsWith(`${pasta}/`))
            || caminho.split("/").some((parte) => !parte || parte === "." || parte === ".." || parte.includes("\\"))
            || !/\.json$/i.test(caminho)
            || !item || !(validarItem ? validarItem(item) : valido({ ...vazio(), [tipo]: [item] }))) {
          throw new Error("Um item do catálogo local está inválido; atualize esta categoria.");
        }
        origensCatalogo.set(item, caminho);
        return item;
      });
    }
    async function json(url) {
      const resposta = await buscar(url, { headers: { Accept: "application/vnd.github+json" } });
      if (!resposta.ok) throw new Error(`GitHub respondeu HTTP ${resposta.status}.`);
      return resposta.json();
    }
    const raiz = await json(api);
    if (!Array.isArray(raiz)) throw new Error("Resposta inválida do catálogo.");
    // Habilidades com formato compatível também podem ser usadas como ritual; caminhos duplicados são ignorados.
    const pastas = tipo === "rituais" ? ["Rituais", "Habilidades"] : [diretorios[tipo]];
    const caminhos = new Set();
    const itens = [];
    for (const pasta of pastas) {
      const entradaPasta = raiz.find((entrada) => entrada.name === pasta);
      if (!entradaPasta) continue;
      if (entradaPasta.type !== "dir") throw new Error(`${pasta} não é uma pasta do catálogo.`);
      async function lerPasta(caminhoPasta) {
        const arquivos = await json(`${api}/${caminhoPasta.split("/").map(encodeURIComponent).join("/")}`);
        if (!Array.isArray(arquivos)) throw new Error(`Resposta inválida da pasta ${caminhoPasta}.`);
        for (const arquivo of arquivos) {
          if (pasta === "Armaduras" && caminhoPasta === pasta && arquivo.type === "dir"
              && ["Capacetes", "Pernas", "Coletes"].includes(arquivo.name)) {
            await lerPasta(`${pasta}/${arquivo.name}`);
            continue;
          }
          if (arquivo.type !== "file" || typeof arquivo.name !== "string" || !/\.json$/i.test(arquivo.name)) continue;
          if (arquivo.name.includes("/") || arquivo.name.includes("\\")) throw new Error(`Nome inválido em ${caminhoPasta}.`);
          const caminho = `${caminhoPasta}/${arquivo.name}`;
          if (caminhos.has(caminho)) continue;
          caminhos.add(caminho);
          let item;
          try {
            item = await json(`${arquivosBrutos}/${caminho.split("/").map(encodeURIComponent).join("/")}`);
          } catch (erro) {
            throw new Error(`Erro ao ler ${caminho}: ${erro.message}`);
          }
          if (tipo === "rituais" && pasta === "Habilidades" && item && typeof item === "object" && !Array.isArray(item)
            && !novoFormato("rituais", item)) continue;
          if (!item || !(validarItem ? validarItem(item) : valido({ ...vazio(), [tipo]: [item] }))) {
            throw new Error(`Item inválido no catálogo: ${caminho}.`);
          }
          origensCatalogo.set(item, caminho);
          itens.push(item);
        }
      }
      await lerPasta(pasta);
    }
    if (armazenamento) await armazenamento.salvar(chaveCache, {
      versao: 1, itens: itens.map((item) => ({ caminho: origensCatalogo.get(item), item }))
    });
    return itens;
  }

  async function invalidarCacheCatalogo(tipo) {
    if (typeof armazenamentoFichas === "undefined") return;
    const limpar = () => armazenamentoFichas.salvar(chaveCacheCatalogo(tipo), null);
    if (typeof navigator !== "undefined" && navigator.locks?.request) {
      await navigator.locks.request(`catalogo-fichas:${tipo}`, limpar);
    } else await limpar();
  }

  return { campos, vazio, efeitoVazio, valido, compativeisColete, transicaoColete, slotArmadura, selecaoArmadurasLegada,
    definirSelecao, removerArmadura, temProtecao, resumoArmaduras,
    ritualAtivo, bonusArmaduraRituais, interpretarDano, resumirDados, rolarDano, unificarDados, dadosCombinadosLegados, dadosRolagem,
    carregarCatalogo, invalidarCacheCatalogo, origemCatalogo: (item) => origensCatalogo.get(item), novoFormato, alcanceEmCasas, imagemValida, detalhesInformativos, resumoEquipamento, efeitosRitualLegado, bonusTeste, ErroDadosDano, condicoes, atributosResistencia, periciasResistencia };
})();

if (typeof module !== "undefined" && module.exports) module.exports = equipamentosFicha;

function renderizarPreviaCatalogo(raiz, tipo, item) {
  raiz.replaceChildren();
  raiz.hidden = !item;
  if (!item) return;
  const nome = document.createElement("h4");
  nome.textContent = item.nome || "Sem nome";
  raiz.append(nome);
  if (item.imagem) {
    const imagem = document.createElement("img");
    imagem.src = item.imagem;
    imagem.alt = item.nome || "Imagem do item";
    imagem.addEventListener("error", () => { imagem.remove(); });
    raiz.append(imagem);
  }
  const detalhes = equipamentosFicha.detalhesInformativos(item);
  if (["armas", "armaduras", "rituais"].includes(tipo)) {
    for (const [rotulo, valor] of equipamentosFicha.resumoEquipamento(tipo, item)) {
      if (!detalhes.some(([existente]) => existente === rotulo)) detalhes.push([rotulo, valor]);
    }
  }
  for (const [campo, rotulo, sufixo] of [
    ["categoria", "Categoria", ""], ["peso", "Peso", " kg"], ["largura", "Largura", " células"],
    ["altura", "Altura", " células"], ["colunas", "Colunas", ""], ["linhas", "Linhas", ""],
    ["reducaoDano", "Redução de dano", ""]
  ]) {
    if (item[campo] !== undefined && !detalhes.some(([nomeCampo]) => nomeCampo === rotulo)) {
      detalhes.push([rotulo, `${item[campo]}${sufixo}`]);
    }
  }
  for (const [rotulo, valor] of detalhes) {
    const linha = document.createElement("p");
    const titulo = document.createElement("strong");
    titulo.textContent = `${rotulo}: `;
    linha.append(titulo, document.createTextNode(valor));
    raiz.append(linha);
  }
}

function criarCampoDadosDano(item, aoAlterar, rotulo = "Dados de dano ou cura") {
    const campo = document.createElement("div");
    campo.className = "campo-dados-dano";
    const titulo = document.createElement("span");
    titulo.textContent = rotulo;
    campo.append(titulo);
    const conteudo = document.createElement("div");
    campo.append(conteudo);

    function renderizarDados() {
      conteudo.replaceChildren();
      let lados;
      try {
        lados = equipamentosFicha.interpretarDano(item.dano === undefined ? "" : item.dano)
          .flatMap((grupo) => Array(grupo.quantidade).fill(grupo.lados));
      } catch (erro) {
        if (!(erro instanceof equipamentosFicha.ErroDadosDano)) throw erro;
        const aviso = document.createElement("p");
        aviso.textContent = `Dado salvo não reconhecido (${erro.message}).`;
        const limpar = document.createElement("button");
        limpar.type = "button";
        limpar.textContent = "Remover dado inválido";
        limpar.addEventListener("click", () => {
          item.dano = "";
          renderizarDados();
          aoAlterar();
        });
        conteudo.append(aviso, limpar);
        return;
      }

      const lista = document.createElement("div");
      lista.className = "dados-dano-editaveis";
      function salvarDados() {
        item.dano = lados.map((valor) => `1d${valor}`).join(" + ");
        aoAlterar();
      }
      lados.forEach((valor, indice) => {
        const grupo = document.createElement("div");
        grupo.className = "dado-dano-editavel";
        const formato = document.createElement("span");
        formato.className = "dado-pericia";
        formato.dataset.lados = String(valor);
        const seletor = document.createElement("select");
        seletor.className = "dado-dano-lados";
        seletor.setAttribute("aria-label", `Tipo do dado de dano ${indice + 1}`);
        const opcoes = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
        if (!opcoes.includes(valor)) opcoes.push(valor);
        opcoes.sort((a, b) => a - b).forEach((opcao) => seletor.add(new Option(String(opcao), String(opcao))));
        seletor.value = String(valor);
        seletor.addEventListener("change", () => {
          lados[indice] = Number(seletor.value);
          formato.dataset.lados = seletor.value;
          salvarDados();
        });
        const remover = document.createElement("button");
        remover.type = "button";
        remover.className = "remover-dado-dano";
        remover.textContent = "×";
        remover.setAttribute("aria-label", `Remover dado de dano ${indice + 1}`);
        remover.addEventListener("click", () => {
          lados.splice(indice, 1);
          salvarDados();
          renderizarDados();
        });
        formato.append(seletor);
        grupo.append(formato, remover);
        lista.append(grupo);
      });
      const adicionar = document.createElement("button");
      adicionar.type = "button";
      adicionar.className = "adicionar-dado-dano";
      adicionar.textContent = "+ Adicionar dado";
      adicionar.disabled = lados.length >= 100;
      adicionar.addEventListener("click", () => {
        lados.push(4);
        salvarDados();
        renderizarDados();
      });
      conteudo.append(lista, adicionar);
    }

    renderizarDados();
    return campo;
}

function criarInterfaceEquipamentos({ raiz, defesa, aoAlterar, aoAtualizarDefesa, aoGuardar }) {
  const nomes = { armas: "Armas", rituais: "Rituais", armaduras: "Armaduras" };
  const singular = { armas: "Arma", rituais: "Ritual", armaduras: "Armadura" };
  const rotulos = {
    nome: "Nome", bonus: "Bônus", efeito: "Efeito no alvo",
    rodadas: "Duração de rodadas", resistencia: "Condição de resistência"
  };
  const listas = {};
  const leiturasImagem = new WeakMap();
  const rituaisDosItens = new WeakMap();
  const status = raiz.querySelector(".status-equipamentos");
  const seletoresArmadura = {
    cabeca: raiz.querySelector(".armadura-equipada-cabeca"),
    tronco: raiz.querySelector(".armadura-equipada"),
    pernas: raiz.querySelector(".armadura-equipada-pernas")
  };
  const resumoArmaduras = raiz.querySelector(".resumo-armaduras");
  let dados = equipamentosFicha.vazio();
  let colete = null;
  const selecaoAtual = () => dados.armadurasEquipadas || { cabeca: null, tronco: dados.armaduraEquipada, pernas: null };

  // Ao acrescentar campos ao formato público, atualize modelo, camposNovos e a validação de equipamentosFicha.
  const modelos = {
    armas: () => ({ nome: "", descricao: "", categoria: "", pericia: "", alcance: 1,
      dano: { dados: "", tipo: "", bonus: 0 }, quantidadeDadosCura: 0, tipoDadosCura: "", bonusCura: 0, duracaoRodadas: 0, condicao: "",
      resistencia: { atributo: "", pericia: "", dificuldade: 0 }, efeitos: efeitoVazio(), propriedades: [], porcentagemRouboVida: 0, tempoAtivacao: 0, peso: 0, largura: 1, altura: 1 }),
    rituais: () => ({ nome: "", custo: 0, alcance: 1, duracaoRodadas: 0, tempoAtivacao: 0, condicao: "", resistencia: { atributo: "", pericia: "", dificuldade: 0 }, descricao: "", isDano: false, isCura: false,
      quantidadeDadosDano: 0, quantidadeDadosCura: 0, tipoDados: "", tipoDadosCura: "", bonusArmadura: 0, bonusDano: 0,
      bonusCura: 0, persistente: false, bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 }, efeitos: efeitoVazio() }),
    armaduras: () => ({ nome: "", descricao: "", categoria: "", slot: "tronco", categoriaPeso: "normal", bonusPericias: 0,
      reducaoDano: 0, caracteristicas: [], penalidades: [], condicoesPassivas: [], imunidades: [], efeitos: efeitoVazio(), peso: 0, largura: 1, altura: 1 })
  };
  const camposNovos = {
    armas: [["nome", "Nome"], ["descricao", "Descrição", "texto"], ["categoria", "Categoria", "categoriaArma"], ["pericia", "Perícia", "periciaArma"],
      ["alcance", "Alcance em casas (0 a 100; 0 = só em si)", "alcance"], ["dano.dados", "Dados de dano", "dados"], ["dano.tipo", "Tipo de dano", "tipoDano"],
      ["dano.bonus", "Bônus de dano", "numero"],
      ["quantidadeDadosCura", "Quantidade de dados de cura", "numero"], ["tipoDadosCura", "Tipo de dado de cura", "tipoDados"], ["bonusCura", "Bônus de cura", "numero"],
      ["duracaoRodadas", "Duração do efeito (rodadas; 0 = instantâneo)", "duracao"],
      ["condicao", "Condição aplicada ao alvo", "condicao"],
      ["resistencia.atributo", "Atributo do teste de resistência", "atributo"], ["resistencia.pericia", "Perícia do teste de resistência", "pericia"],
      ["resistencia.dificuldade", "Dificuldade da resistência (0 = sem teste)", "numero"], ["propriedades", "Propriedades", "marcas"],
      ["efeitos.danoVida", "Dano à vida (área/efeitos)", "dadosUnico"], ["efeitos.danoSanidade", "Dano à sanidade", "dadosUnico"],
      ["efeitos.cura", "Cura à vida", "dadosUnico"], ["efeitos.curaSanidade", "Cura à sanidade", "dadosUnico"],
      ["efeitos.area", "Área de efeito (casas)", "area"], ["efeitos.condicao", "Condição aplicada", "condicao"],
      ["efeitos.duracao", "Duração da condição (turnos)", "duracao"], ["efeitos.remove", "Condições removidas", "condicoes"],
      ["efeitos.negar.atributo", "Atributo para negar", "atributo"], ["efeitos.negar.pericia", "Perícia para negar", "pericia"],
      ["efeitos.negar.dificuldade", "Dificuldade de negação", "numero"], ["efeitos.resistir.atributo", "Atributo para resistir", "atributo"],
      ["efeitos.resistir.pericia", "Perícia para resistir", "pericia"], ["efeitos.resistir.dificuldade", "Dificuldade de resistência", "numero"],
      ["porcentagemRouboVida", "Roubo de vida (%)", "numero"], ["tempoAtivacao", "Tempo de ativação (turnos)", "duracao"], ["peso", "Peso", "numero"],
      ["largura", "Largura (células)", "dimensao"], ["altura", "Altura (células)", "dimensao"]],
    rituais: [["nome", "Nome"], ["descricao", "Descrição", "texto"], ["custo", "Custo", "numero"],
      ["alcance", "Alcance em casas (0 a 100; 0 = só em si)", "alcance"], ["tempoAtivacao", "Tempo de ativação (turnos)", "duracao"],
      ["condicao", "Condição aplicada ao alvo", "condicao"],
      ["resistencia.atributo", "Atributo do teste de resistência", "atributo"], ["resistencia.pericia", "Perícia do teste de resistência", "pericia"],
      ["resistencia.dificuldade", "Dificuldade da resistência (0 = sem teste)", "numeroOpcional"],
      ["isDano", "Causa dano", "booleano"], ["isCura", "Causa cura", "booleano"],
      ["quantidadeDadosDano", "Quantidade de dados de dano", "numero"], ["quantidadeDadosCura", "Quantidade de dados de cura", "numero"],
      ["tipoDados", "Tipo de dado de dano", "tipoDados"], ["tipoDadosCura", "Tipo de dado de cura", "tipoDados"],
      ["bonusDano", "Bônus de dano", "numero"], ["bonusCura", "Bônus de cura", "numero"],
      ["bonusArmadura", "Bônus de armadura", "numero"],       ["bonusPericia.nome", "Perícia beneficiada", "pericia"],
      ["bonusPericia.bonus", "Bônus de perícia", "numero"],       ["bonusAtributo.nome", "Atributo beneficiado", "atributo"],
      ["bonusAtributo.bonus", "Bônus de atributo", "numero"], ["duracaoRodadas", "Duração do efeito (rodadas; 0 = instantâneo)", "duracao"],
      ["efeitos.danoVida", "Dano à vida (área/efeitos)", "dadosUnico"], ["efeitos.danoSanidade", "Dano à sanidade", "dadosUnico"],
      ["efeitos.cura", "Cura à vida", "dadosUnico"], ["efeitos.curaSanidade", "Cura à sanidade", "dadosUnico"],
      ["efeitos.area", "Área de efeito (casas)", "area"], ["efeitos.condicao", "Condição aplicada", "condicao"],
      ["efeitos.duracao", "Duração da condição (turnos)", "duracao"], ["efeitos.remove", "Condições removidas", "condicoes"],
      ["efeitos.negar.atributo", "Atributo para negar", "atributo"], ["efeitos.negar.pericia", "Perícia para negar", "pericia"],
      ["efeitos.negar.dificuldade", "Dificuldade de negação", "numero"], ["efeitos.resistir.atributo", "Atributo para resistir", "atributo"],
      ["efeitos.resistir.pericia", "Perícia para resistir", "pericia"], ["efeitos.resistir.dificuldade", "Dificuldade de resistência", "numero"],
      ["persistente", "Persistente (manter exige gastar PD)", "booleano"]],
    armaduras: [["nome", "Nome"], ["descricao", "Descrição", "texto"], ["categoria", "Categoria", "categoriaArmadura"],
      ["reducaoDano", "Redução de dano / Defesa", "numero"], ["caracteristicas", "Características", "marcas"],
      ["penalidades", "Penalidades (perícias)", "lista"],
      ["condicoesPassivas", "Condições passivas no combate", "marcas"],
      ["imunidades", "Imune a estas condições", "marcas"],
      ["efeitos.danoVida", "Dano à vida quando atingido", "dadosUnico"], ["efeitos.danoSanidade", "Dano à sanidade quando atingido", "dadosUnico"],
      ["efeitos.cura", "Cura à vida quando atingido", "dadosUnico"], ["efeitos.curaSanidade", "Cura à sanidade quando atingido", "dadosUnico"],
      ["efeitos.area", "Área do efeito (casas)", "area"], ["efeitos.condicao", "Condição aplicada ao atacante", "condicao"],
      ["efeitos.duracao", "Duração da condição (turnos)", "duracao"], ["efeitos.remove", "Condições removidas", "condicoes"],
      ["efeitos.negar.atributo", "Atributo para negar", "atributo"], ["efeitos.negar.pericia", "Perícia para negar", "pericia"],
      ["efeitos.negar.dificuldade", "Dificuldade de negação", "numero"], ["efeitos.resistir.atributo", "Atributo para resistir", "atributo"],
      ["efeitos.resistir.pericia", "Perícia para resistir", "pericia"], ["efeitos.resistir.dificuldade", "Dificuldade de resistência", "numero"],
      ["peso", "Peso", "numero"],
      ["largura", "Largura (células)", "dimensao"], ["altura", "Altura (células)", "dimensao"]]
  };
  const novoFormato = equipamentosFicha.novoFormato;
  const { condicoes, atributosResistencia, periciasResistencia } = equipamentosFicha;

  function atualizarDefesa() {
    const selecao = selecaoAtual();
    const textoEfeitos = (dadosFicha, sel) => {
      const pecas = Object.values(sel).filter((i) => i !== null && dadosFicha.armaduras?.[i]).map((i) => dadosFicha.armaduras[i]);
      const juntar = (campo) => [...new Set(pecas.flatMap((peca) => peca[campo] || []))].join(", ");
      const passivas = juntar("condicoesPassivas");
      const imunes = juntar("imunidades");
      return `${passivas ? ` · Passivas: ${passivas}` : ""}${imunes ? ` · Imune a: ${imunes}` : ""}`;
    };
    const equipada = equipamentosFicha.temProtecao(selecao, colete);
    if (defesa.tagName === "INPUT") defesa.readOnly = equipada;
    if (equipamentosFicha.valido(dados)) {
      const resumo = equipamentosFicha.resumoArmaduras(dados, selecao, colete);
      if (equipada) defesa.value = resumo.reducaoDano;
      resumoArmaduras.textContent = `RD total: ${resumo.reducaoDano} · Bônus: +${resumo.bonusPericias} Furt/Atl/Acr/Vig · Penalidade: -${resumo.passosPenalidade} passo(s)${textoEfeitos(dados, selecao)}`;
    } else {
      resumoArmaduras.textContent = "Corrija os dados inválidos da armadura para atualizar o resumo.";
    }
    aoAtualizarDefesa();
  }

  function atualizarSeletor() {
    const selecao = selecaoAtual();
    Object.entries(seletoresArmadura).forEach(([slot, seletor]) => {
      seletor.replaceChildren(new Option("Nenhuma armadura", ""));
      dados.armaduras.forEach((item, indice) => {
        if (equipamentosFicha.slotArmadura(item) === slot) seletor.add(new Option(item.nome || `Armadura ${indice + 1}`, String(indice)));
      });
      seletor.value = selecao[slot] === null ? "" : String(selecao[slot]);
    });
  }

  function criarItem(tipo, item, indice) {
    const padraoEfeito = equipamentosFicha.efeitoVazio();
    item.efeitos = { ...padraoEfeito, ...item.efeitos,
      negar: { ...padraoEfeito.negar, ...item.efeitos?.negar },
      resistir: { ...padraoEfeito.resistir, ...item.efeitos?.resistir } };
    const bloco = document.createElement("article");
    bloco.className = "item-equipamento";
    if (!rituaisDosItens.has(item)) rituaisDosItens.set(item, simbolosPopups.sortearRituais(3));
    rituaisDosItens.get(item).forEach((indiceRitual, posicao) => {
      const numero = String(indiceRitual + 1).padStart(2, "0");
      bloco.style.setProperty(`--ritual-equipamento-${posicao + 1}`, `url("../rpg/imagens/rituais/otimizados/ritual-${numero}.webp")`);
    });
    const cabecalho = document.createElement("div");
    cabecalho.className = "cabecalho-equipamento";
    const moldura = document.createElement("div");
    moldura.className = "imagem-equipamento";
    const imagem = document.createElement("img");
    imagem.alt = "";
    const semImagem = document.createElement("span");
    semImagem.textContent = "Sem imagem";
    moldura.append(imagem, semImagem);
    const identificacao = document.createElement("div");
    identificacao.className = "identificacao-equipamento";
    const categoria = document.createElement("span");
    categoria.className = "categoria-equipamento";
    categoria.textContent = singular[tipo];
    const titulo = document.createElement("h4");
    const resumoValores = document.createElement("dl");
    resumoValores.className = "resumo-equipamento";
    const abrir = document.createElement("button");
    const remover = document.createElement("button");
    let guardar;
    function atualizarResumo() {
      titulo.textContent = item.nome || `${singular[tipo]} ${indice + 1}`;
      abrir.textContent = `Detalhes de ${titulo.textContent}`;
      abrir.setAttribute("aria-label", abrir.textContent);
      remover.setAttribute("aria-label", `Remover ${titulo.textContent} da ficha`);
      if (guardar) guardar.setAttribute("aria-label", `Guardar ${titulo.textContent} na mochila`);
      resumoValores.replaceChildren(...equipamentosFicha.resumoEquipamento(tipo, item).map(([nome, valor]) => {
        const entrada = document.createElement("div");
        const rotulo = document.createElement("dt");
        const conteudo = document.createElement("dd");
        rotulo.textContent = nome;
        conteudo.textContent = valor;
        entrada.append(rotulo, conteudo);
        return entrada;
      }));
    }
    function atualizarImagem() {
      imagem.hidden = !item.imagem;
      semImagem.hidden = Boolean(item.imagem);
      if (item.imagem) imagem.src = item.imagem;
      else imagem.removeAttribute("src");
    }
    atualizarResumo();
    atualizarImagem();
    identificacao.append(categoria, titulo, resumoValores);
    cabecalho.append(moldura, identificacao);
    bloco.append(cabecalho);

    const detalhes = document.createElement("dialog");
    detalhes.className = "menu-ficha-dialog dialogo-equipamento";
    detalhes.setAttribute("aria-label", `Detalhes de ${singular[tipo].toLowerCase()} ${indice + 1}`);
    const conteudoDialogo = document.createElement("div");
    conteudoDialogo.className = "menu-ficha-dialog-conteudo";
    const fechar = document.createElement("button");
    fechar.type = "button";
    fechar.className = "menu-ficha-dialog-fechar";
    fechar.setAttribute("aria-label", "Fechar detalhes");
    fechar.textContent = "×";
    const tituloDialogo = document.createElement("h2");
    tituloDialogo.textContent = `Detalhes e edição — ${singular[tipo]}`;
    const camposItem = document.createElement("div");
    camposItem.className = "campos-equipamento";
    function fecharDetalhes() {
      const invalido = detalhes.querySelector('input[type="number"]:invalid');
      if (invalido) {
        invalido.reportValidity();
        return;
      }
      detalhes.close();
    }
    fechar.addEventListener("click", fecharDetalhes);
    detalhes.addEventListener("cancel", (evento) => {
      evento.preventDefault();
      fecharDetalhes();
    });
    const concluir = document.createElement("button");
    concluir.type = "button";
    concluir.textContent = "Concluir";
    concluir.addEventListener("click", fecharDetalhes);
    conteudoDialogo.append(fechar, tituloDialogo, camposItem, concluir);
    detalhes.append(conteudoDialogo);
    abrir.type = "button";
    abrir.className = "abrir-detalhes-equipamento";
    abrir.addEventListener("click", () => {
      simbolosPopups.sortear(detalhes);
      detalhes.showModal();
    });
    const acoes = document.createElement("div");
    acoes.className = "acoes-equipamento";
    acoes.append(abrir, remover);
    if (tipo !== "rituais") {
      guardar = document.createElement("button");
      guardar.type = "button";
      guardar.className = "guardar-equipamento";
      guardar.textContent = "Guardar na mochila";
      guardar.setAttribute("aria-label", `Guardar ${item.nome || singular[tipo]} na mochila`);
      guardar.addEventListener("click", () => {
        try {
          aoGuardar(tipo === "armas" ? "arma" : "armadura", indice);
          status.textContent = "";
        } catch (erro) {
          status.textContent = erro.message;
        }
      });
      acoes.append(guardar);
    }
    bloco.append(acoes, detalhes);

    const labelImagem = document.createElement("label");
    labelImagem.textContent = "Imagem do item (PNG, JPEG, WebP ou GIF; até 3 MB)";
    const arquivoImagem = document.createElement("input");
    arquivoImagem.type = "file";
    arquivoImagem.accept = "image/png,image/jpeg,image/webp,image/gif";
    arquivoImagem.addEventListener("change", () => {
      const arquivo = arquivoImagem.files[0];
      if (!arquivo) return;
      const leitura = (leiturasImagem.get(item) || 0) + 1;
      leiturasImagem.set(item, leitura);
      arquivoImagem.value = "";
      if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(arquivo.type) || arquivo.size > 3 * 1024 * 1024) {
        status.textContent = "Escolha uma imagem PNG, JPEG, WebP ou GIF de até 3 MB.";
        return;
      }
      const leitor = new FileReader();
      leitor.addEventListener("error", () => {
        if (leitura === leiturasImagem.get(item) && dados[tipo].includes(item)) status.textContent = "Não foi possível carregar a imagem do item.";
      });
      leitor.addEventListener("load", () => {
        if (leitura !== leiturasImagem.get(item) || !dados[tipo].includes(item)) return;
        if (typeof leitor.result !== "string" || !equipamentosFicha.imagemValida(leitor.result)) {
          status.textContent = "O arquivo selecionado não é uma imagem válida.";
          return;
        }
        const teste = new Image();
        teste.onload = () => {
          if (leitura !== leiturasImagem.get(item) || !dados[tipo].includes(item)) return;
          item.imagem = leitor.result;
          if (bloco.isConnected) atualizarImagem();
          else renderizar();
          status.textContent = "";
          aoAlterar();
        };
        teste.onerror = () => {
          if (leitura === leiturasImagem.get(item) && dados[tipo].includes(item)) status.textContent = "O arquivo selecionado não é uma imagem válida.";
        };
        teste.src = leitor.result;
      });
      leitor.readAsDataURL(arquivo);
    });
    labelImagem.append(arquivoImagem);
    const removerImagem = document.createElement("button");
    removerImagem.type = "button";
    removerImagem.textContent = "Remover imagem";
    removerImagem.addEventListener("click", () => {
      leiturasImagem.set(item, (leiturasImagem.get(item) || 0) + 1);
      delete item.imagem;
      atualizarImagem();
      status.textContent = "";
      aoAlterar();
    });
    camposItem.append(labelImagem, removerImagem);

    if (tipo === "armaduras") {
      const label = document.createElement("label");
      label.className = "controle-armadura-equipada";
      const marcar = document.createElement("input");
      marcar.type = "checkbox";
      marcar.className = "marcar-armadura-equipada";
      marcar.checked = Object.values(selecaoAtual()).includes(indice);
      const erroArmadura = document.createElement("p");
      erroArmadura.setAttribute("role", "status");
      marcar.addEventListener("change", () => {
        if (!selecionarArmadura(equipamentosFicha.slotArmadura(item), marcar.checked ? indice : null)) erroArmadura.textContent = status.textContent;
      });
      label.append(marcar, document.createTextNode("Equipada"));
      camposItem.append(label, erroArmadura);
      const labelSlot = document.createElement("label");
      labelSlot.textContent = "Espaço da armadura";
      const campoSlot = document.createElement("select");
      [["cabeca", "Cabeça"], ["tronco", "Tronco"], ["pernas", "Pernas"]].forEach(([valor, texto]) => campoSlot.add(new Option(texto, valor)));
      campoSlot.value = equipamentosFicha.slotArmadura(item);
      campoSlot.addEventListener("change", () => {
        if (Object.values(selecaoAtual()).includes(indice)) {
          campoSlot.value = equipamentosFicha.slotArmadura(item);
          erroArmadura.textContent = "Desequipe a peça antes de mudar seu espaço.";
          return;
        }
        item.slot = campoSlot.value;
        erroArmadura.textContent = "";
        atualizarSeletor();
        aoAlterar();
      });
      labelSlot.append(campoSlot);
      const labelCategoria = document.createElement("label");
      labelCategoria.textContent = "Categoria de peso";
      const campoCategoria = document.createElement("select");
      [["normal", "Normal"], ["leve", "Leve"], ["pesada", "Pesada"]].forEach(([valor, texto]) => campoCategoria.add(new Option(texto, valor)));
      campoCategoria.value = item.categoriaPeso || "normal";
      campoCategoria.addEventListener("change", () => {
        item.categoriaPeso = campoCategoria.value;
        atualizarDefesa();
        aoAlterar();
      });
      labelCategoria.append(campoCategoria);
      camposItem.append(labelSlot, labelCategoria);
      criarCamposNovos([["bonusPericias", "Bônus de perícias (peça leve)", "numero"]]);
    }

    if (tipo === "rituais" && !novoFormato(tipo, item)) {
      const label = document.createElement("label");
      label.textContent = "Tipo de efeito";
      const seletor = document.createElement("select");
      seletor.setAttribute("aria-label", `Tipo de efeito do ritual ${indice + 1}`);
      seletor.add(new Option("Dano", "somente-dano"));
      seletor.add(new Option("Cura", "somente-cura"));
      seletor.add(new Option("Dano e cura", "ambos"));
      seletor.add(new Option("Sem dano ou cura", "nenhum"));
      const atual = equipamentosFicha.efeitosRitualLegado(item);
      seletor.value = atual.temDano && atual.temCura ? "ambos"
        : atual.temCura ? "somente-cura" : atual.temDano ? "somente-dano" : "nenhum";
      seletor.addEventListener("change", () => {
        if (item.tipoEfeito === "cura" && !item.cura && item.dano) {
          item.cura = item.dano;
          item.dano = "";
        }
        item.tipoEfeito = seletor.value;
        renderizar();
        const dialogoAtualizado = listas[tipo].children[indice].querySelector(".dialogo-equipamento");
        simbolosPopups.sortear(dialogoAtualizado);
        dialogoAtualizado.showModal();
        aoAlterar();
      });
      label.append(seletor);
      camposItem.append(label);
    }

    function criarCamposNovos(camposLista) {
      camposLista.forEach(([caminho, titulo, formato]) => {
        const partes = caminho.split(".");
        const obter = () => partes.reduce((valor, parte) => valor && typeof valor === "object" ? valor[parte] : undefined, item);
        const definir = (valor) => {
          let destino = item;
          for (const parte of partes.slice(0, -1)) {
            if (!destino[parte] || typeof destino[parte] !== "object" || Array.isArray(destino[parte])) destino[parte] = {};
            destino = destino[parte];
          }
          destino[partes[partes.length - 1]] = valor;
        };
        if (formato === "dados") {
          const proxy = { dano: obter() || "" };
          camposItem.append(criarCampoDadosDano(proxy, () => { definir(proxy.dano); atualizarResumo(); aoAlterar(); }));
          return;
        }
        if (formato === "dadosUnico") {
          const rotulo = document.createElement("label");
          rotulo.textContent = titulo;
          const seletor = document.createElement("select");
          seletor.append(new Option("Nenhum", ""));
          [4, 6, 8, 10, 12, 20].forEach((lados) => {
            for (let quantidade = 1; quantidade <= 10; quantidade += 1) {
              const formula = `${quantidade}d${lados}`;
              seletor.add(new Option(formula, formula));
            }
          });
          if (obter() && ![...seletor.options].some((opcao) => opcao.value === obter())) seletor.add(new Option(obter(), obter()));
          seletor.value = obter() || "";
          seletor.addEventListener("change", () => { definir(seletor.value); atualizarResumo(); aoAlterar(); });
          rotulo.append(seletor);
          camposItem.append(rotulo);
          return;
        }
        if (["atributo", "pericia", "condicao", "categoriaArma", "categoriaArmadura", "periciaArma", "tipoDados", "tipoDano", "natureza"].includes(formato)) {
          const rotulo = document.createElement("label");
          rotulo.textContent = titulo;
          const seletor = document.createElement("select");
          const opcoes = formato === "natureza" ? [["calor", "Calor"], ["luz", "Luz"], ["calorELuz", "Calor e luz"]]
            : formato === "atributo" ? atributosResistencia
            : formato === "condicao" ? condicoes.slice(1)
              : formato === "tipoDados" ? [["", "Nenhum"], ...[4, 6, 8, 10, 12, 20].map((n) => [`d${n}`, `d${n}`])]
                : formato === "tipoDano" ? [["", "Nenhum"], ...["Contundente", "Cortante", "Morte", "Perfurante"].map((n) => [n, n])]
                  : formato === "categoriaArma" ? [["", "Nenhuma"], ["Arma corpo a corpo", "Arma corpo a corpo"], ["Arma de projétil", "Arma de projétil"],
                    ["Canalizadora", "Canalizadora"], ["Leve", "Leve"], ["Amaldiçoada", "Amaldiçoada"]]
                    : formato === "categoriaArmadura" ? [["", "Nenhuma"], ["Armadura leve", "Armadura leve"], ["Armadura normal", "Armadura normal"],
                      ["Armadura pesada", "Armadura pesada"], ["Leve", "Leve"], ["leve", "leve"], ["media", "Média"], ["pesada", "Pesada"]]
                      : periciasResistencia;
          if (formato === "periciaArma") opcoes.push(["Luta + Bruxaria", "Luta + Bruxaria"]);
          seletor.append(new Option("Nenhum", ""), ...opcoes.map(([valor, nome]) => new Option(nome, valor)));
          seletor.value = opcoes.some(([valor]) => valor === obter()) ? obter() : "";
          seletor.addEventListener("change", () => { definir(seletor.value); atualizarResumo(); aoAlterar(); });
          rotulo.append(seletor);
          camposItem.append(rotulo);
          return;
        }
        if (formato === "condicoes") {
          const rotulo = document.createElement("label");
          rotulo.textContent = titulo;
          const seletor = document.createElement("select");
          seletor.multiple = true;
          seletor.setAttribute("aria-label", titulo);
          condicoes.slice(1).forEach(([valor, nome]) => {
            const opcao = new Option(nome, valor);
            opcao.selected = (obter() || []).includes(valor);
            seletor.add(opcao);
          });
          seletor.addEventListener("change", () => { definir([...seletor.selectedOptions].map((opcao) => opcao.value)); atualizarResumo(); aoAlterar(); });
          rotulo.append(seletor);
          camposItem.append(rotulo);
          return;
        }
        const catalogo = typeof propriedadesEquipamento !== "undefined" ? propriedadesEquipamento : null;
        if (formato === "marcas" && catalogo) {
          const grupo = catalogo.criarSeletor({ titulo, tabela: { propriedades: catalogo.arma, caracteristicas: catalogo.armadura }[caminho] || catalogo.condicoes, atuais: obter(),
            aoAlterar: (valor) => { definir(valor); atualizarResumo(); aoAlterar(); } });
          grupo.classList.add("campo-equipamento-amplo");
          camposItem.append(grupo);
          return;
        }
        if (formato === "lista") {
          const rotulo = document.createElement("label");
          rotulo.textContent = titulo;
          const seletor = document.createElement("select");
          seletor.multiple = true;
          seletor.setAttribute("aria-label", titulo);
          periciasResistencia.forEach(([valor, nome]) => {
            const opcao = new Option(nome, valor);
            opcao.selected = (obter() || []).includes(valor);
            seletor.add(opcao);
          });
          seletor.addEventListener("change", () => { definir([...seletor.selectedOptions].map((opcao) => opcao.value)); atualizarResumo(); aoAlterar(); });
          rotulo.append(seletor);
          camposItem.append(rotulo);
          return;
        }
        if (typeof obter() === "string" && !["nome", "descricao", "dano"].includes(caminho) && !formato) {
          throw new Error(`O campo ${caminho} não possui parâmetros definidos.`);
        }
        const label = document.createElement("label");
        label.textContent = titulo;
        if (formato === "texto") label.className = "campo-equipamento-amplo";
        const entrada = document.createElement(formato === "texto" ? "textarea" : "input");
        if (formato === "booleano") {
          entrada.type = "checkbox";
          entrada.checked = Boolean(obter());
        } else {
          if (formato === "numero" || formato === "numeroOpcional" || formato === "dimensao" || formato === "alcance"
            || formato === "area" || formato === "duracao") {
            entrada.type = "number";
            entrada.min = formato === "dimensao" || formato === "area" ? "1" : "0";
            if (formato === "alcance") entrada.max = "100";
            if (formato === "area") entrada.max = "20";
            if (formato === "duracao") entrada.max = caminho === "tempoAtivacao" ? "20" : "100";
            if (caminho.startsWith("quantidadeDados") || caminho === "porcentagemRouboVida" || caminho === "resistencia.dificuldade") entrada.max = "100";
            entrada.step = caminho === "peso" ? "any" : "1";
            entrada.required = formato !== "numeroOpcional" && formato !== "alcance";
          }
          if (caminho === "nome") entrada.type = "text";
          entrada.value = formato === "alcance" ? equipamentosFicha.alcanceEmCasas(obter())
            : (obter() === undefined || obter() === null ? (formato === "dimensao" || caminho === "peso" ? 1 : formato === "numero" ? 0 : "") : obter());
        }
        entrada.addEventListener("input", () => {
          let valor = entrada.value;
          if (formato === "booleano") valor = entrada.checked;
          else if (formato === "alcance") valor = entrada.value === "" ? (caminho === "duracaoRodadas" ? 0 : "") : Math.min(100, Math.max(0, Math.trunc(Number(entrada.value))));
          else if (["numero", "numeroOpcional", "dimensao", "area", "duracao"].includes(formato)) valor = entrada.value === "" ? null : Number(entrada.value);
          if (formato === "numeroOpcional" && valor === null) {
            if (partes.length === 1) delete item[partes[0]];
            else if (item[partes[0]] && typeof item[partes[0]] === "object") delete item[partes[0]][partes[1]];
          } else definir(valor);
          atualizarResumo();
          if (tipo === "armaduras" && caminho === "nome") atualizarSeletor();
          if (tipo === "armaduras" && ["reducaoDano", "bonusPericias"].includes(caminho)) atualizarDefesa();
          aoAlterar();
        });
        label.append(entrada);
        camposItem.append(label);
      });
    }

    let curaLegadaNoDano = tipo === "rituais" && item.tipoEfeito === "cura" && !item.cura && Boolean(item.dano);
    function separarCuraLegada() {
      if (!curaLegadaNoDano) return;
      item.cura = item.dano;
      item.dano = "";
      curaLegadaNoDano = false;
    }

    if (novoFormato(tipo, item)) {
      criarCamposNovos(camposNovos[tipo]);
    } else equipamentosFicha.campos[tipo].forEach((campo) => {
      if (campo === "resistencia") return;
      if (campo === "efeito") {
        criarCamposNovos([["efeito", "Condição aplicada", "condicao"]]);
        return;
      }
      if (campo === "rodadas") {
        criarCamposNovos([["rodadas", "Duração do efeito (turnos)", "duracao"]]);
        return;
      }
      if (campo === "dano") {
        if (tipo === "rituais") {
          const proxy = { dano: curaLegadaNoDano ? "" : item.dano || "" };
          camposItem.append(criarCampoDadosDano(proxy, () => {
            separarCuraLegada();
            item.dano = proxy.dano;
            atualizarResumo();
            aoAlterar();
          }, "Dados de dano"));
          return;
        }
        camposItem.append(criarCampoDadosDano(item, () => { atualizarResumo(); aoAlterar(); }));
        return;
      }
      const label = document.createElement("label");
      label.textContent = rotulos[campo];
      const entrada = document.createElement("input");
      if (campo === "bonus") {
        entrada.type = "number";
        entrada.min = "0";
        entrada.step = "1";
        entrada.required = true;
      }
      entrada.value = item[campo] === undefined ? "" : item[campo];
      entrada.addEventListener("input", () => {
        item[campo] = entrada.value;
        atualizarResumo();
        if (tipo === "armaduras" && campo === "nome") atualizarSeletor();
        if (tipo === "armaduras" && campo === "bonus") atualizarDefesa();
        status.textContent = campo === "bonus" && !entrada.validity.valid ? "Informe um bônus inteiro não negativo." : "";
        aoAlterar();
      });

      label.append(entrada);
      camposItem.append(label);
    });

    if (!novoFormato(tipo, item) && (tipo === "rituais" || item.cura !== undefined)) {
      const campoCura = { dano: curaLegadaNoDano ? item.dano : item.cura || "" };
      camposItem.append(criarCampoDadosDano(campoCura, () => {
        separarCuraLegada();
        item.cura = campoCura.dano;
        atualizarResumo();
        aoAlterar();
      }, tipo === "rituais" ? "Dados de cura" : "Dados adicionais legados (somados ao dano)"));
    }

    if (!novoFormato(tipo, item) && tipo !== "rituais") {
      criarCamposNovos([
        ["descricao", "Descrição", "texto"], ["peso", "Peso", "numero"], ["largura", "Largura (células)", "dimensao"], ["altura", "Altura (células)", "dimensao"],
        ...camposNovos[tipo].filter(([caminho]) => caminho.startsWith("efeitos."))
      ]);
    }

    if (tipo === "rituais" && !novoFormato(tipo, item)) {
      criarCamposNovos([
        ["descricao", "Descrição", "texto"], ["custo", "Custo", "numeroOpcional"], ["alcance", "Alcance em casas (0 a 100; 0 = só em si)", "alcance"],
        ["condicao", "Condição aplicada ao alvo", "condicao"],
        ["resistencia.atributo", "Atributo do teste de resistência", "atributo"], ["resistencia.pericia", "Perícia do teste de resistência", "pericia"],
        ["resistencia.dificuldade", "Dificuldade da resistência (0 = sem teste)", "numeroOpcional"],
        ["bonusDano", "Bônus de dano", "numeroOpcional"], ["bonusCura", "Bônus de cura", "numeroOpcional"],
        ["bonusArmadura", "Bônus de armadura", "numeroOpcional"], ["bonusPericia.nome", "Perícia beneficiada", "pericia"],
        ["bonusPericia.bonus", "Bônus de perícia", "numeroOpcional"], ["bonusAtributo.nome", "Atributo beneficiado", "atributo"],
        ["bonusAtributo.bonus", "Bônus de atributo", "numeroOpcional"], ["tempoAtivacao", "Tempo de ativação (turnos)", "duracao"],
        ...camposNovos.rituais.filter(([caminho]) => caminho.startsWith("efeitos."))
      ]);
    }

    remover.type = "button";
    remover.className = "remover-equipamento";
    remover.textContent = "Remover da ficha";
    remover.addEventListener("click", () => {
      if (!confirm(`Remover ${titulo.textContent} da ficha?`)) return;
      if (tipo === "armaduras") {
        const estavaEquipada = Object.values(selecaoAtual()).includes(indice);
        dados = equipamentosFicha.removerArmadura(dados, indice);
        if (estavaEquipada && !equipamentosFicha.temProtecao(selecaoAtual(), colete)) defesa.value = dados.defesaSemArmadura;
      } else dados[tipo].splice(indice, 1);
      renderizar();
      atualizarDefesa();
      aoAlterar();
    });
    return bloco;
  }

  function renderizarColete() {
    listas.armaduras.querySelector(".armadura-colete")?.remove();
    if (colete?.equipado && colete.armaduraEmbutida) {
      const bloco = document.createElement("article");
      bloco.className = "item-equipamento armadura-colete";
      const cabecalho = document.createElement("div");
      cabecalho.className = "cabecalho-equipamento";
      const moldura = document.createElement("div");
      moldura.className = "imagem-equipamento";
      if (colete.imagem) {
        const imagem = document.createElement("img");
        imagem.src = colete.imagem;
        imagem.alt = "";
        imagem.addEventListener("error", () => { moldura.textContent = "Imagem indisponível"; });
        moldura.append(imagem);
      } else moldura.textContent = "Sem imagem";
      const conteudo = document.createElement("div");
      conteudo.className = "identificacao-equipamento";
      const titulo = document.createElement("h4");
      titulo.textContent = colete.nome;
      const descricao = document.createElement("p");
      descricao.textContent = `Colete tático equipado · Redução de dano: ${colete.reducaoDano}`;
      conteudo.append(titulo, descricao);
      cabecalho.append(moldura, conteudo);
      bloco.append(cabecalho);
      listas.armaduras.append(bloco);
    }
  }

  function renderizar() {
    Object.keys(nomes).forEach((tipo) => {
      listas[tipo].replaceChildren(...dados[tipo].map((item, indice) => criarItem(tipo, item, indice)));
    });
    renderizarColete();
    atualizarSeletor();
  }

  Object.keys(nomes).forEach((tipo) => {
    const secao = document.createElement("section");
    secao.className = "secao-equipamentos";
    const titulo = document.createElement("h3");
    titulo.textContent = nomes[tipo];
    const lista = document.createElement("div");
    lista.className = "lista-equipamentos";
    listas[tipo] = lista;
    const adicionar = document.createElement("button");
    adicionar.type = "button";
    adicionar.textContent = `+ Adicionar ${singular[tipo].toLowerCase()}`;
    adicionar.addEventListener("click", () => {
      const item = modelos[tipo]();
      dados[tipo].push(item);
      renderizar();
      aoAlterar();
    });
    const catalogo = document.createElement("button");
    catalogo.type = "button";
    catalogo.textContent = "Buscar no catálogo";
    const opcoes = document.createElement("select");
    opcoes.setAttribute("aria-label", `Catálogo de ${nomes[tipo].toLowerCase()}`);
    opcoes.hidden = true;
    const incluir = document.createElement("button");
    incluir.type = "button";
    incluir.textContent = "Adicionar do catálogo";
    incluir.hidden = true;
    const previa = document.createElement("div");
    previa.className = "previa-catalogo-ficha";
    previa.hidden = true;
    let itensCatalogo = [];
    catalogo.addEventListener("click", async () => {
      catalogo.disabled = true;
      opcoes.hidden = true;
      incluir.hidden = true;
      previa.hidden = true;
      status.textContent = `Carregando catálogo de ${nomes[tipo].toLowerCase()}...`;
      try {
        itensCatalogo = await equipamentosFicha.carregarCatalogo(tipo);
        opcoes.replaceChildren(...itensCatalogo.map((item, i) => new Option(
          tipo === "rituais" ? `${item.nome || "Sem nome"} (${equipamentosFicha.origemCatalogo(item)})` : item.nome || "Sem nome", String(i))));
        opcoes.hidden = incluir.hidden = !itensCatalogo.length;
        renderizarPreviaCatalogo(previa, tipo, itensCatalogo[Number(opcoes.value)]);
        status.textContent = itensCatalogo.length
          ? tipo === "rituais" ? "Catálogo carregado. Itens de Habilidades também são listados; escolha os que usar como ritual."
            : `Catálogo de ${nomes[tipo].toLowerCase()} carregado.`
          : `Catálogo de ${nomes[tipo].toLowerCase()} vazio ou pasta ainda inexistente.`;
      } catch (erro) {
        status.textContent = `Não foi possível carregar o catálogo: ${erro.message}`;
      } finally {
        catalogo.disabled = false;
      }
    });
    opcoes.addEventListener("change", () => renderizarPreviaCatalogo(previa, tipo, itensCatalogo[Number(opcoes.value)]));
    incluir.addEventListener("click", () => {
      if (!itensCatalogo[Number(opcoes.value)]) return;
      dados[tipo].push(structuredClone(itensCatalogo[Number(opcoes.value)]));
      renderizar();
      aoAlterar();
    });
    secao.append(titulo, lista, opcoes, previa, incluir);
    raiz.querySelector(".grupos-equipamentos").append(secao);
  });

  function selecionarArmadura(slot, indice) {
    if (slot === "tronco" && !equipamentosFicha.compativeisColete(colete, indice)) {
      status.textContent = "Desequipe o colete tático com armadura antes de equipar outra peça no tronco.";
      atualizarSeletor();
      listas.armaduras.querySelectorAll(".marcar-armadura-equipada").forEach((marcar, posicao) => {
        marcar.checked = Object.values(selecaoAtual()).includes(posicao);
      });
      return false;
    }
    const anterior = selecaoAtual()[slot];
    if (anterior !== null && anterior !== indice) {
      try {
        aoGuardar("armadura", anterior);
      } catch (erro) {
        status.textContent = erro.message;
        atualizarSeletor();
        listas.armaduras.querySelectorAll(".marcar-armadura-equipada").forEach((marcar, posicao) => {
          marcar.checked = Object.values(selecaoAtual()).includes(posicao);
        });
        return false;
      }
      if (indice !== null && indice > anterior) indice -= 1;
    }
    status.textContent = "";
    const selecao = { ...selecaoAtual() };
    if (!equipamentosFicha.temProtecao(selecao, colete) && indice !== null) dados.defesaSemArmadura = defesa.value;
    selecao[slot] = indice;
    dados = equipamentosFicha.definirSelecao(dados, selecao);
    if (!equipamentosFicha.temProtecao(selecao, colete)) defesa.value = dados.defesaSemArmadura;
    atualizarSeletor();
    listas.armaduras.querySelectorAll(".marcar-armadura-equipada").forEach((marcar, posicao) => {
      marcar.checked = Object.values(selecao).includes(posicao);
    });
    atualizarDefesa();
    aoAlterar();
    return true;
  }

  Object.entries(seletoresArmadura).forEach(([slot, seletor]) => seletor.addEventListener("change", () => {
    selecionarArmadura(slot, seletor.value === "" ? null : Number(seletor.value));
  }));

  // Fichas antigas passam a usar os nomes da lista de seleção.
  const nomesAtuais = (item, campo, tipo) => typeof propriedadesEquipamento !== "undefined" && Array.isArray(item[campo])
    ? { ...item, [campo]: propriedadesEquipamento.atualizarNomes(item[campo], tipo) } : item;

  function carregar(novos, coleteSalvo = null) {
    if (!equipamentosFicha.valido(novos)) throw new Error("Os equipamentos da ficha são inválidos.");
    dados = novos === undefined ? equipamentosFicha.vazio() : {
      ...novos,
      armas: novos.armas.map(equipamentosFicha.unificarDados).map((arma) => nomesAtuais(arma, "propriedades", "arma")),
      rituais: novos.rituais.map(equipamentosFicha.unificarDados),
      armaduras: novos.armaduras.map(equipamentosFicha.unificarDados).map((armadura) => nomesAtuais(armadura, "caracteristicas", "armadura"))
    };
    colete = coleteSalvo;
    status.textContent = "";
    renderizar();
    atualizarDefesa();
  }

  function aplicarColete(novo) {
    const selecao = selecaoAtual();
    if (!equipamentosFicha.compativeisColete(novo, selecao.tronco)) {
      throw new Error("Desequipe a armadura do tronco antes de equipar este colete tático.");
    }
    const tinhaProtecao = equipamentosFicha.temProtecao(selecao, colete);
    const temProtecao = equipamentosFicha.temProtecao(selecao, novo);
    if (!tinhaProtecao && temProtecao) dados.defesaSemArmadura = defesa.value;
    if (tinhaProtecao && !temProtecao) defesa.value = dados.defesaSemArmadura;
    colete = novo;
    renderizarColete();
    atualizarDefesa();
  }

  function podeSalvar() {
    const invalido = raiz.querySelector('.item-equipamento input[type="number"]:invalid');
    if (invalido || !equipamentosFicha.valido(dados)) {
      status.textContent = "Corrija os campos inválidos dos equipamentos antes de salvar.";
      raiz.open = true;
      if (invalido) {
        const dialogo = invalido.closest("dialog");
        // Um modal aberto dentro de um painel oculto (modo jogável) deixaria a página inteira inerte e invisível.
        if (dialogo && !dialogo.open && raiz.getClientRects().length > 0) {
          simbolosPopups.sortear(dialogo);
          dialogo.showModal();
        }
        invalido.reportValidity();
      }
      return false;
    }
    if (status.textContent === "Corrija os campos inválidos dos equipamentos antes de salvar.") status.textContent = "";
    return true;
  }

  renderizar();
  return {
    carregar,
    aplicarColete,
    podeSalvar,
    coletar: () => structuredClone(dados),
    resumoArmaduras: () => equipamentosFicha.resumoArmaduras(dados, selecaoAtual(), colete),
    armaduraEquipada: () => dados.armaduraEquipada !== null ? { ...dados.armaduras[dados.armaduraEquipada] }
      : colete?.equipado && colete.armaduraEmbutida ? { ...colete } : null,
    listarAtaque: () => [
      ...dados.armas.map((item) => ({ ...item, tipo: "Arma" })),
      ...dados.rituais.map((item, indice) => ({ ...item, tipo: "Ritual", indiceRitual: indice }))
    ],
    rituaisAtivos: () => dados.rituais.filter(equipamentosFicha.ritualAtivo).map((item) => ({ ...item })),
    bonusArmaduraRituais: () => equipamentosFicha.bonusArmaduraRituais(dados.rituais),
    definirRitualAtivo(indice, ativo) {
      const item = dados.rituais[indice];
      if (!item || item.persistente !== true) return false;
      if (Boolean(item.ativo) === ativo) return true;
      item.ativo = ativo;
      renderizar();
      aoAtualizarDefesa();
      aoAlterar();
      return true;
    }
  };
}
