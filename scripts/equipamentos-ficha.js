const equipamentosFicha = (() => {
  class ErroDadosDano extends Error {}
  const camposComuns = ["nome", "bonus", "efeito", "dano", "rodadas", "resistencia"];
  const campos = { armas: camposComuns, rituais: camposComuns, armaduras: camposComuns };
  const diretorios = { armas: "Armas", rituais: "Rituais", armaduras: "Armaduras" };
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos";
  const arquivosBrutos = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/equipamentos";
  const origensCatalogo = new WeakMap();

  function imagemValida(imagem) {
    return imagem === undefined || /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=\r\n]+$/i.test(imagem);
  }

  function vazio() {
    return { armas: [], rituais: [], armaduras: [], armaduraEquipada: null, defesaSemArmadura: "" };
  }

  function novoFormato(tipo, item) {
    // Distingue itens do catálogo atual dos formatos antigos ainda presentes em fichas salvas.
    return tipo === "armas" ? typeof item.dano === "object" && item.dano !== null
      : tipo === "armaduras" ? item.reducaoDano !== undefined
      : item.isDano !== undefined || item.isCura !== undefined || item.quantidadeDadosDano !== undefined;
  }

  function valido(dados) {
    if (dados === undefined) return true;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) return false;
    const numero = (valor, inteiro = false) => valor === undefined
      || (typeof valor === "number" && Number.isFinite(valor) && valor >= 0 && (!inteiro || Number.isSafeInteger(valor)));
    const texto = (valor) => valor === undefined || typeof valor === "string";
    const lista = (valor) => valor === undefined || (Array.isArray(valor) && valor.every((entrada) => typeof entrada === "string"));
    function formatoPublico(tipo, item) {
      if (!["categoria", "pericia", "alcance", "duracao", "tipoDados", "tipoDadosCura"].every((campo) => texto(item[campo]))) return false;
      if (!["peso", "preco", "porcentagemRouboVida"].every((campo) => numero(item[campo]))) return false;
      if (!["reducaoDano", "custo", "quantidadeDadosDano", "quantidadeDadosCura", "bonusArmadura", "bonusDano", "bonusCura"]
        .every((campo) => numero(item[campo], true))) return false;
      if (!["propriedades", "caracteristicas", "penalidades"].every((campo) => lista(item[campo]))) return false;
      if (!["isDano", "isCura", "equipada"].every((campo) => item[campo] === undefined || typeof item[campo] === "boolean")) return false;
      if (tipo === "armas" && item.dano && typeof item.dano === "object"
        && (!texto(item.dano.dados) || !texto(item.dano.tipo) || !numero(item.dano.bonus, true))) return false;
      if (tipo === "rituais") {
        if (item.resistencia && typeof item.resistencia === "object"
          && (!texto(item.resistencia.teste) || !numero(item.resistencia.dificuldade, true))) return false;
        if (!["bonusPericia", "bonusAtributo"].every((campo) => item[campo] === undefined
          || (item[campo] && typeof item[campo] === "object" && !Array.isArray(item[campo])
            && texto(item[campo].nome) && numero(item[campo].bonus, true)))) return false;
      }
      return true;
    }
    if (!Object.entries(campos).every(([tipo, nomes]) => Array.isArray(dados[tipo])
      && dados[tipo].every((item) => item && typeof item === "object" && !Array.isArray(item)
        && typeof item.nome === "string" && imagemValida(item.imagem)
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
          || (tipo === "rituais" && typeof item.resistencia === "object" && !Array.isArray(item.resistencia)))
        && (item.tipoEfeito === undefined || ["dano", "cura", "ambos", "nenhum", "somente-dano", "somente-cura"].includes(item.tipoEfeito))
        && [...nomes.filter((nome) => !["nome", "bonus", "dano", "resistencia"].includes(nome)), "descricao", "cura"]
          .every((nome) => item[nome] === undefined || typeof item[nome] === "string")))) return false;
    if (typeof dados.defesaSemArmadura !== "string"
      || (dados.defesaSemArmadura !== "" && !Number.isFinite(Number(dados.defesaSemArmadura)))) return false;
    return dados.armaduraEquipada === null || (Number.isInteger(dados.armaduraEquipada)
      && dados.armaduraEquipada >= 0 && dados.armaduraEquipada < dados.armaduras.length);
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
      return { dano: item.dano.dados || "", cura: "", bonusAtaque: 0,
        bonusDano: numero(item.dano.bonus), bonusCura: 0, temDano: true, temCura: false };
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
    incluir("Alcance", item.alcance);
    if (item.dano && typeof item.dano === "object") incluir("Tipo de dano", item.dano.tipo);
    if (Array.isArray(item.propriedades) && item.propriedades.length) incluir("Propriedades", item.propriedades.join(", "));
    if (item.porcentagemRouboVida) incluir("Roubo de vida", `${item.porcentagemRouboVida}%`);
    incluir("Custo", item.custo);
    if (item.resistencia && typeof item.resistencia === "object") {
      const { teste, dificuldade } = item.resistencia;
      incluir("Resistência", [teste, dificuldade === undefined ? "" : `dificuldade ${dificuldade}`].filter(Boolean).join(" · "));
    } else incluir("Resistência", item.resistencia);
    incluir("Efeito", item.efeito);
    incluir("Duração", item.duracao);
    incluir("Rodadas", item.rodadas);
    if (item.bonusArmadura) incluir("Bônus de armadura", item.bonusArmadura);
    for (const [campo, rotulo] of [["bonusPericia", "Bônus de perícia"], ["bonusAtributo", "Bônus de atributo"]]) {
      const bonus = item[campo];
      if (bonus && (bonus.nome || bonus.bonus)) incluir(rotulo, [bonus.nome, `+${bonus.bonus || 0}`].filter(Boolean).join(" "));
    }
    return linhas;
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
    return linhas;
  }

  async function carregarCatalogo(tipo, buscar = fetch) {
    if (!diretorios[tipo]) throw new Error("Tipo de catálogo desconhecido.");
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
      const arquivos = await json(`${api}/${pasta}`);
      if (!Array.isArray(arquivos)) throw new Error(`Resposta inválida da pasta ${pasta}.`);
      for (const arquivo of arquivos) {
        if (arquivo.type !== "file" || typeof arquivo.name !== "string" || !/\.json$/i.test(arquivo.name)) continue;
        const caminho = `${pasta}/${arquivo.name}`;
        if (caminhos.has(caminho)) continue;
        caminhos.add(caminho);
        let item;
        try {
          item = await json(`${arquivosBrutos}/${pasta}/${encodeURIComponent(arquivo.name)}`);
        } catch (erro) {
          throw new Error(`Erro ao ler ${caminho}: ${erro.message}`);
        }
        if (pasta === "Habilidades" && item && typeof item === "object" && !Array.isArray(item)
          && !novoFormato("rituais", item)) continue;
        if (!item || !valido({ ...vazio(), [tipo]: [item] })) {
          throw new Error(`Item inválido no catálogo: ${caminho}.`);
        }
        origensCatalogo.set(item, caminho);
        itens.push(item);
      }
    }
    return itens;
  }

  return { campos, vazio, valido, interpretarDano, resumirDados, rolarDano, unificarDados, dadosCombinadosLegados, dadosRolagem,
    carregarCatalogo, origemCatalogo: (item) => origensCatalogo.get(item), novoFormato, imagemValida, detalhesInformativos, resumoEquipamento, efeitosRitualLegado, bonusTeste, ErroDadosDano };
})();

if (typeof module !== "undefined" && module.exports) module.exports = equipamentosFicha;

function criarCampoDadosDano(item, aoAlterar, rotulo = "Dados de dano ou cura") {
    // Permite corrigir texto legado inválido em vez de descartá-lo ao abrir o editor visual.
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
        aviso.textContent = `Dano salvo não reconhecido: ${erro.message} Corrija o texto para editar os dados.`;
        const entrada = document.createElement("textarea");
        entrada.rows = 2;
        entrada.setAttribute("aria-label", "Corrigir dados de dano");
        entrada.value = item.dano;
        entrada.addEventListener("input", () => {
          item.dano = entrada.value;
          aoAlterar();
        });
        entrada.addEventListener("change", renderizarDados);
        conteudo.append(aviso, entrada);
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

function criarInterfaceEquipamentos({ raiz, defesa, aoAlterar, aoAtualizarDefesa }) {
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
  const seletorArmadura = raiz.querySelector(".armadura-equipada");
  let dados = equipamentosFicha.vazio();

  // Ao acrescentar campos ao formato público, atualize modelo, camposNovos e a validação de equipamentosFicha.
  const modelos = {
    armas: () => ({ nome: "", descricao: "", categoria: "", pericia: "", alcance: "",
      dano: { dados: "", tipo: "", bonus: 0 }, propriedades: [], porcentagemRouboVida: 0, peso: 0, preco: 0 }),
    rituais: () => ({ nome: "", custo: 0, resistencia: null, descricao: "", isDano: false, isCura: false,
      quantidadeDadosDano: 0, quantidadeDadosCura: 0, tipoDados: "", tipoDadosCura: "", bonusArmadura: 0, bonusDano: 0,
      bonusCura: 0, efeito: "", duracao: "", bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 } }),
    armaduras: () => ({ nome: "", descricao: "", categoria: "", reducaoDano: 0, caracteristicas: [], penalidades: [], peso: 0, preco: 0 })
  };
  const camposNovos = {
    armas: [["nome", "Nome"], ["descricao", "Descrição", "texto"], ["categoria", "Categoria"], ["pericia", "Perícia"],
      ["alcance", "Alcance"], ["dano.dados", "Dados de dano", "dados"], ["dano.tipo", "Tipo de dano"],
      ["dano.bonus", "Bônus de dano", "numero"], ["propriedades", "Propriedades (uma por linha)", "lista"],
      ["porcentagemRouboVida", "Roubo de vida (%)", "numero"], ["peso", "Peso", "numero"]],
    rituais: [["nome", "Nome"], ["descricao", "Descrição", "texto"], ["custo", "Custo", "numero"],
      ["resistencia.teste", "Teste de resistência"], ["resistencia.dificuldade", "Dificuldade da resistência", "numeroOpcional"],
      ["isDano", "Causa dano", "booleano"], ["isCura", "Causa cura", "booleano"],
      ["quantidadeDadosDano", "Quantidade de dados de dano", "numero"], ["quantidadeDadosCura", "Quantidade de dados de cura", "numero"],
      ["tipoDados", "Tipo de dado de dano (ex.: d8)"], ["tipoDadosCura", "Tipo de dado de cura (vazio usa o tipo de dano)"],
      ["bonusDano", "Bônus de dano", "numero"], ["bonusCura", "Bônus de cura", "numero"],
      ["bonusArmadura", "Bônus de armadura", "numero"], ["bonusPericia.nome", "Perícia beneficiada"],
      ["bonusPericia.bonus", "Bônus de perícia", "numero"], ["bonusAtributo.nome", "Atributo beneficiado"],
      ["bonusAtributo.bonus", "Bônus de atributo", "numero"], ["efeito", "Efeito", "texto"], ["duracao", "Duração"]],
    armaduras: [["nome", "Nome"], ["descricao", "Descrição", "texto"], ["categoria", "Categoria"],
      ["reducaoDano", "Redução de dano / Defesa", "numero"], ["caracteristicas", "Características (uma por linha)", "lista"],
      ["penalidades", "Penalidades (uma por linha)", "lista"], ["peso", "Peso", "numero"]]
  };
  const novoFormato = equipamentosFicha.novoFormato;

  function atualizarDefesa() {
    const equipada = dados.armaduraEquipada !== null;
    if (defesa.tagName === "INPUT") defesa.readOnly = equipada;
    if (equipada) {
      const armadura = dados.armaduras[dados.armaduraEquipada];
      defesa.value = armadura.reducaoDano === undefined ? armadura.bonus : armadura.reducaoDano;
    }
    aoAtualizarDefesa();
  }

  function atualizarSeletor() {
    seletorArmadura.replaceChildren(new Option("Nenhuma armadura", ""));
    dados.armaduras.forEach((item, indice) => {
      seletorArmadura.add(new Option(item.nome || `Armadura ${indice + 1}`, String(indice)));
    });
    seletorArmadura.value = dados.armaduraEquipada === null ? "" : String(dados.armaduraEquipada);
  }

  function criarItem(tipo, item, indice) {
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
    function atualizarResumo() {
      titulo.textContent = item.nome || `${singular[tipo]} ${indice + 1}`;
      abrir.textContent = `Detalhes de ${titulo.textContent}`;
      abrir.setAttribute("aria-label", abrir.textContent);
      remover.setAttribute("aria-label", `Remover ${titulo.textContent} da ficha`);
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
      marcar.checked = dados.armaduraEquipada === indice;
      marcar.addEventListener("change", () => selecionarArmadura(marcar.checked ? indice : null));
      label.append(marcar, document.createTextNode("Equipada"));
      camposItem.append(label);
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
        const obter = () => partes.length === 1 ? item[partes[0]]
          : partes[0] === "resistencia" && partes[1] === "teste" && typeof item.resistencia === "string"
            ? item.resistencia : (item[partes[0]] || {})[partes[1]];
        const definir = (valor) => {
          if (partes.length === 1) item[partes[0]] = valor;
          else {
            if (!item[partes[0]] || typeof item[partes[0]] !== "object") {
              const anterior = item[partes[0]];
              item[partes[0]] = partes[0] === "resistencia" && typeof anterior === "string" ? { teste: anterior } : {};
            }
            item[partes[0]][partes[1]] = valor;
          }
        };
        if (formato === "dados") {
          const proxy = { dano: obter() || "" };
          camposItem.append(criarCampoDadosDano(proxy, () => { definir(proxy.dano); atualizarResumo(); aoAlterar(); }));
          return;
        }
        const label = document.createElement("label");
        label.textContent = titulo;
        if (formato === "texto" || formato === "lista") label.className = "campo-equipamento-amplo";
        const entrada = document.createElement(formato === "texto" || formato === "lista" ? "textarea" : "input");
        if (formato === "booleano") {
          entrada.type = "checkbox";
          entrada.checked = Boolean(obter());
        } else {
          if (formato === "numero" || formato === "numeroOpcional") {
            entrada.type = "number";
            entrada.min = "0";
            if (caminho.startsWith("quantidadeDados") || caminho === "porcentagemRouboVida") entrada.max = "100";
            entrada.step = ["peso", "preco"].includes(caminho) ? "any" : "1";
            entrada.required = formato === "numero";
          }
          entrada.value = formato === "lista" && Array.isArray(obter()) ? obter().join("\n")
            : (obter() === undefined || obter() === null ? (formato === "numero" ? 0 : "") : obter());
        }
        entrada.addEventListener("input", () => {
          let valor = entrada.value;
          if (formato === "booleano") valor = entrada.checked;
          else if (formato === "lista") valor = entrada.value.split("\n").map((linha) => linha.trim()).filter(Boolean);
          else if (formato === "numero" || formato === "numeroOpcional") valor = entrada.value === "" ? null : Number(entrada.value);
          if (formato === "numeroOpcional" && valor === null) {
            if (partes.length === 1) delete item[partes[0]];
            else if (item[partes[0]] && typeof item[partes[0]] === "object") delete item[partes[0]][partes[1]];
          } else definir(valor);
          atualizarResumo();
          if (tipo === "armaduras" && caminho === "nome") atualizarSeletor();
          if (tipo === "armaduras" && caminho === "reducaoDano" && dados.armaduraEquipada === indice) atualizarDefesa();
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
      if (tipo === "rituais" && campo === "resistencia") return;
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
      if (["resistencia", "efeito", "rodadas"].includes(campo)) label.className = "campo-equipamento-amplo";
      const entrada = document.createElement(["resistencia", "efeito", "rodadas"].includes(campo) ? "textarea" : "input");
      if (campo === "bonus") {
        entrada.type = "number";
        entrada.min = "0";
        entrada.step = "1";
        entrada.required = true;
      } else if (entrada.tagName === "TEXTAREA") {
        entrada.rows = 2;
      }
      entrada.value = item[campo] === undefined ? "" : item[campo];
      entrada.addEventListener("input", () => {
        item[campo] = entrada.value;
        atualizarResumo();
        if (tipo === "armaduras" && campo === "nome") atualizarSeletor();
        if (tipo === "armaduras" && campo === "bonus" && dados.armaduraEquipada === indice) atualizarDefesa();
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

    if (tipo === "rituais" && !novoFormato(tipo, item)) {
      criarCamposNovos([
        ["descricao", "Descrição", "texto"], ["custo", "Custo", "numeroOpcional"],
        ["resistencia.teste", "Teste de resistência"], ["resistencia.dificuldade", "Dificuldade da resistência", "numeroOpcional"],
        ["bonusDano", "Bônus de dano", "numeroOpcional"], ["bonusCura", "Bônus de cura", "numeroOpcional"],
        ["bonusArmadura", "Bônus de armadura", "numeroOpcional"], ["bonusPericia.nome", "Perícia beneficiada"],
        ["bonusPericia.bonus", "Bônus de perícia", "numeroOpcional"], ["bonusAtributo.nome", "Atributo beneficiado"],
        ["bonusAtributo.bonus", "Bônus de atributo", "numeroOpcional"], ["duracao", "Duração"]
      ]);
    }

    remover.type = "button";
    remover.className = "remover-equipamento";
    remover.textContent = "Remover da ficha";
    remover.addEventListener("click", () => {
      if (!confirm(`Remover ${titulo.textContent} da ficha?`)) return;
      if (tipo === "armaduras" && dados.armaduraEquipada === indice) {
        defesa.value = dados.defesaSemArmadura;
        dados.armaduraEquipada = null;
      } else if (tipo === "armaduras" && dados.armaduraEquipada > indice) {
        dados.armaduraEquipada -= 1;
      }
      dados[tipo].splice(indice, 1);
      renderizar();
      atualizarDefesa();
      aoAlterar();
    });
    return bloco;
  }

  function renderizar() {
    Object.keys(nomes).forEach((tipo) => {
      listas[tipo].replaceChildren(...dados[tipo].map((item, indice) => criarItem(tipo, item, indice)));
    });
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
    let itensCatalogo = [];
    catalogo.addEventListener("click", async () => {
      catalogo.disabled = true;
      opcoes.hidden = true;
      incluir.hidden = true;
      status.textContent = `Carregando catálogo de ${nomes[tipo].toLowerCase()}...`;
      try {
        itensCatalogo = await equipamentosFicha.carregarCatalogo(tipo);
        opcoes.replaceChildren(...itensCatalogo.map((item, i) => new Option(
          tipo === "rituais" ? `${item.nome || "Sem nome"} (${equipamentosFicha.origemCatalogo(item)})` : item.nome || "Sem nome", String(i))));
        opcoes.hidden = incluir.hidden = !itensCatalogo.length;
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
    incluir.addEventListener("click", () => {
      if (!itensCatalogo[Number(opcoes.value)]) return;
      dados[tipo].push(structuredClone(itensCatalogo[Number(opcoes.value)]));
      renderizar();
      aoAlterar();
    });
    secao.append(titulo, lista, adicionar, catalogo, opcoes, incluir);
    raiz.querySelector(".grupos-equipamentos").append(secao);
  });

  function selecionarArmadura(indice) {
    if (dados.armaduraEquipada === null && indice !== null) dados.defesaSemArmadura = defesa.value;
    dados.armaduraEquipada = indice;
    if (dados.armaduraEquipada === null) defesa.value = dados.defesaSemArmadura;
    seletorArmadura.value = indice === null ? "" : String(indice);
    listas.armaduras.querySelectorAll(".marcar-armadura-equipada").forEach((marcar, posicao) => {
      marcar.checked = posicao === indice;
    });
    atualizarDefesa();
    aoAlterar();
  }

  seletorArmadura.addEventListener("change", () => {
    selecionarArmadura(seletorArmadura.value === "" ? null : Number(seletorArmadura.value));
  });

  function carregar(novos) {
    if (!equipamentosFicha.valido(novos)) throw new Error("Os equipamentos da ficha são inválidos.");
    dados = novos === undefined ? equipamentosFicha.vazio() : {
      ...novos,
      armas: novos.armas.map(equipamentosFicha.unificarDados),
      rituais: novos.rituais.map(equipamentosFicha.unificarDados),
      armaduras: novos.armaduras.map(equipamentosFicha.unificarDados)
    };
    status.textContent = "";
    renderizar();
    atualizarDefesa();
  }

  function podeSalvar() {
    const invalido = raiz.querySelector('.item-equipamento input[type="number"]:invalid');
    if (invalido || !equipamentosFicha.valido(dados)) {
      status.textContent = "Corrija os campos inválidos dos equipamentos antes de salvar.";
      raiz.open = true;
      if (invalido) {
        const dialogo = invalido.closest("dialog");
        if (dialogo && !dialogo.open) {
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
    podeSalvar,
    coletar: () => structuredClone(dados),
    armaduraEquipada: () => dados.armaduraEquipada === null ? null : { ...dados.armaduras[dados.armaduraEquipada] },
    listarAtaque: () => [
      ...dados.armas.map((item) => ({ ...item, tipo: "Arma" })),
      ...dados.rituais.map((item) => ({ ...item, tipo: "Ritual" }))
    ]
  };
}
