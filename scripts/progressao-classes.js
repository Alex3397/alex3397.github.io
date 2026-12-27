const progressaoClasses = (() => {
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // Os dados vêm de rpg/progressao/arquetipos.json (arquetipos, aliasesClasses e modificadores por marco) e de um arquivo
  // numérico por classe ou subclasse. O valor base de cada habilidade vem de rpg/equipamentos/Habilidades/.
  const dados = {};
  let regras = { arquetipos: {}, aliasesClasses: {}, progressao: {} };
  const carregamentos = new Map();
  // Ordem em que os modificadores numéricos são descritos.
  const chaves = ["custo", "bonusDano", "bonusCura", "bonusArmadura", "quantidadeDadosDano", "quantidadeDadosCura",
    "passosTipoDados", "passosTipoDadosCura", "bonusPericia", "bonusAtributo", "dificuldade"];
  const chaveEdicoes = "progressao-classes-edicoes-v1";
  let baseRegras;
  let baseDados;

  const PESOS_PD = Object.freeze({
    armadura: 0.5, pericia: 2, atributo: 3, condicao: 3, alcance: 0.25, area: 1,
    turno: 1, maxTurnosAdicionais: 10, persistente: 8, dificuldade: 0.2, dificuldadeBase: 10,
    funcaoAdicional: 2, invocado: 4, vidaFixa: 0.1, percentualVida: 1 / 25, divisor: 4,
    riscos: Object.freeze({ nenhum: 0, moderado: 0.25, alto: 0.5 })
  });
  const positivo = (valor) => Number.isFinite(Number(valor)) ? Math.max(0, Number(valor)) : 0;
  const mediaDados = (quantidade, tipo) => {
    const lados = /^d?(\d+)$/i.exec(String(tipo || "").trim());
    return lados ? positivo(quantidade) * (Number(lados[1]) + 1) / 2 : 0;
  };
  const mediaExpressao = (expressao) => {
    const partes = /^(\d+)d(\d+)$/i.exec(String(expressao || "").trim());
    return partes ? mediaDados(partes[1], partes[2]) : 0;
  };
  const possuiPoderEstruturado = (detalhes) => detalhes && ["isDano", "isCura", "bonusArmadura", "bonusPericia",
    "bonusAtributo", "efeitos", "condicao", "invocacao", "danoSanidade"]
    .some((campo) => Object.hasOwn(detalhes, campo));

  function avaliarPoder(detalhes = {}) {
    const d = detalhes || {};
    const e = d.efeitos || {};
    const inv = d.invocacao;
    const partes = [];
    let pontos = 0;
    let funcoes = 0;
    const somar = (rotulo, valor, funcao = false) => {
      if (valor <= 0) return;
      pontos += valor;
      if (funcao) funcoes += 1;
      partes.push({ rotulo, pontos: Math.round(valor * 100) / 100 });
    };
    somar("Dano à vida", (d.isDano ? mediaDados(d.quantidadeDadosDano, d.tipoDados) + positivo(d.bonusDano) : 0)
      + mediaExpressao(e.danoVida), true);
    somar("Cura à vida", (d.isCura ? mediaDados(d.quantidadeDadosCura, d.tipoDadosCura || d.tipoDados) + positivo(d.bonusCura) : 0)
      + mediaExpressao(e.cura), true);
    somar("Dano à sanidade", mediaExpressao(d.danoSanidade) + (d.danoSanidade ? positivo(d.bonusDanoSanidade) : 0)
      + mediaExpressao(e.danoSanidade), true);
    somar("Cura à sanidade", mediaExpressao(e.curaSanidade), true);
    somar("Armadura", positivo(d.bonusArmadura) * PESOS_PD.armadura, true);
    somar("Bônus de perícia", d.bonusPericia?.nome ? positivo(d.bonusPericia.bonus) * PESOS_PD.pericia : 0, true);
    somar("Bônus de atributo", d.bonusAtributo?.nome ? positivo(d.bonusAtributo.bonus) * PESOS_PD.atributo : 0, true);
    const condicao = e.condicao || d.condicao;
    if (condicao) somar("Condição aplicada", PESOS_PD.condicao, true);
    const removidas = Array.isArray(e.remove) ? new Set(e.remove.filter(Boolean)).size : 0;
    somar("Condições removidas", removidas * PESOS_PD.condicao, true);
    if (inv && typeof inv === "object" && inv.modelo) {
      somar("Invocação", PESOS_PD.invocado + 100 * PESOS_PD.percentualVida, true);
    }
    if (funcoes > 0) {
      somar("Alcance", Math.max(positivo(d.alcance), inv?.modelo ? 1 : 0) * PESOS_PD.alcance);
      somar("Área", Math.max(0, positivo(e.area) - 1) * PESOS_PD.area);
      const persistente = d.persistente === true || Boolean(inv?.modelo);
      const duracaoLegada = /^(?:at[eé]\s+)?(\d+)\s*(?:turnos?|rodadas?)$/i.exec(String(d.duracao || "").trim());
      const duracao = Math.max(positivo(d.duracaoRodadas), positivo(e.duracao), positivo(duracaoLegada?.[1]));
      somar("Duração", persistente ? PESOS_PD.persistente
        : Math.min(PESOS_PD.maxTurnosAdicionais, Math.max(0, duracao - 1)) * PESOS_PD.turno);
      const temTeste = (teste) => teste && teste.dificuldade && (teste.teste || teste.atributo || teste.pericia);
      const testes = [temTeste(e.resistir) ? e.resistir : d.resistencia, e.negar];
      for (const teste of testes) {
        if (teste && (teste.teste || teste.atributo || teste.pericia)) {
          somar("Dificuldade", Math.max(0, positivo(teste.dificuldade) - PESOS_PD.dificuldadeBase) * PESOS_PD.dificuldade);
        }
      }
      somar("Funções adicionais", Math.max(0, funcoes - 1) * PESOS_PD.funcaoAdicional);
    }
    const custoBase = funcoes ? Math.max(1, Math.ceil(pontos / PESOS_PD.divisor)) : 0;
    const nivelRisco = pontos >= 24 ? "alto" : pontos >= 12 ? "médio" : "baixo";
    return { pontos: Math.round(pontos * 100) / 100, partes, custoBase, nivelRisco, funcoes };
  }

  function calcularCustoPD(detalhes = {}, modificador = 0) {
    const d = detalhes || {};
    if (d.tipoCusto !== undefined && !["", "ativo", "passivo"].includes(d.tipoCusto)) throw new Error("Tipo de custo inválido.");
    if (d.riscoCusto !== undefined && !Object.hasOwn(PESOS_PD.riscos, d.riscoCusto)) throw new Error("Risco de custo inválido.");
    const custoLegado = String(d.custo ?? "").trim();
    const passiva = d.tipoCusto === "passivo" || (d.tipoCusto !== "ativo" && /^(?:0(?:\s*pd)?|passiv[ao])$/i.test(custoLegado));
    if (passiva) return 0;
    if (!possuiPoderEstruturado(d)) {
      const valor = /^(\d+)(?:\s*pd)?$/i.exec(custoLegado);
      return valor && Number(valor[1]) > 0 ? Math.max(1, Number(valor[1]) + Number(modificador || 0)) : 0;
    }
    const { custoBase } = avaliarPoder(d);
    if (!custoBase) return 0;
    const reducao = PESOS_PD.riscos[d.riscoCusto] || 0;
    const custo = Math.max(1, Math.max(1, Math.round(custoBase * (1 - reducao))) + Number(modificador || 0));
    return Math.max(1, Math.ceil(custo / 2));
  }

  const arquivoHabilidade = (nome) => normalizar(nome).replace(/ /g, "_");

  // Nomes canônicos (um arquivo cada) listados nos arquétipos; sinônimos ficam em aliasesClasses e não geram arquivos.
  function classesCanonicas(fonte = regras) {
    return [...new Set(Object.values(fonte.arquetipos || {}).flat().map(normalizar).filter(Boolean))];
  }

  function definir(novasRegras, classes) {
    baseRegras = structuredClone({ arquetipos: {}, aliasesClasses: {}, progressao: {}, ...novasRegras });
    baseDados = Object.fromEntries(classes.map(({ classe, habilidades }) => [normalizar(classe), structuredClone(habilidades || [])]));
    atualizarEdicoes();
  }

  function lerEdicoes() {
    if (typeof localStorage === "undefined") return {};
    const texto = localStorage.getItem(chaveEdicoes);
    if (!texto) return {};
    const conteudo = JSON.parse(texto);
    if (!conteudo || Array.isArray(conteudo) || typeof conteudo !== "object") throw new Error("As progressões locais estão inválidas.");
    return conteudo;
  }

  function validarEdicao(classe, edicao) {
    const fixas = Object.hasOwn(baseDados, classe) ? baseDados[classe] : [];
    const nomes = edicao && Array.isArray(edicao.habilidades) ? edicao.habilidades.map((h) => normalizar(h && h.nome)) : [];
    // As habilidades do arquivo da classe mantêm nome e ordem; as cadastradas pelo usuário vêm depois, com nomes únicos.
    if (edicao && edicao.aliases !== undefined) {
      const aliases = Array.isArray(edicao.aliases) ? edicao.aliases.map(normalizar) : [];
      const ocupados = new Set([...classesCanonicas(baseRegras), ...Object.entries(baseRegras.aliasesClasses || {})
        .filter(([dona]) => dona !== classe).flatMap(([, nomes]) => nomes)]);
      if (!Array.isArray(edicao.aliases) || aliases.some((alias) => !alias || alias === classe || ocupados.has(alias))
        || new Set(aliases).size !== aliases.length) {
        throw new Error("Aliases inválidos: use nomes únicos que não pertençam a outra classe.");
      }
    }
    if (!classe || !edicao || !Object.hasOwn(baseRegras.arquetipos, edicao.arquetipo)
      || !Array.isArray(edicao.habilidades) || edicao.habilidades.length < fixas.length
      || nomes.some((nomeHabilidade) => !nomeHabilidade) || new Set(nomes).size !== nomes.length
      || fixas.some((h, i) => edicao.habilidades[i].nome !== h.nome)
      || edicao.habilidades.some((h) => typeof h.nome !== "string" || !h.marcos
        || typeof h.marcos !== "object" || Array.isArray(h.marcos)
        || Object.entries(h.marcos).some(([nivel, mods]) => !/^[1-9]\d*$/.test(nivel) || !Number.isSafeInteger(Number(nivel))
          || !mods || Array.isArray(mods) || typeof mods !== "object" || !Object.keys(mods).length
          || Object.entries(mods).some(([campo, valor]) => !chaves.includes(campo) || !Number.isSafeInteger(valor)
            || Math.abs(valor) > 1000 || (["quantidadeDadosDano", "quantidadeDadosCura", "passosTipoDados", "passosTipoDadosCura"].includes(campo) && valor < 0))))) {
      throw new Error("Progressão inválida: revise o arquétipo, os nomes das habilidades, os níveis e os modificadores.");
    }
  }

  function atualizarEdicoes() {
    regras = structuredClone(baseRegras);
    Object.keys(dados).forEach((chave) => delete dados[chave]);
    Object.assign(dados, structuredClone(baseDados));
    const compartilhadas = typeof configuracoesMestre !== "undefined" ? configuracoesMestre.obter().progresso : {};
    for (const [classe, edicao] of Object.entries({ ...compartilhadas, ...lerEdicoes() })) {
      validarEdicao(classe, edicao);
      for (const lista of Object.values(regras.arquetipos)) {
        const indice = lista.indexOf(classe);
        if (indice !== -1) lista.splice(indice, 1);
      }
      regras.arquetipos[edicao.arquetipo].push(classe);
      if (edicao.aliases) {
        regras.aliasesClasses ||= {};
        if (edicao.aliases.length) regras.aliasesClasses[classe] = edicao.aliases.map(normalizar);
        else delete regras.aliasesClasses[classe];
      }
      dados[classe] ||= [];
      edicao.habilidades.forEach((h, i) => {
        if (dados[classe][i]) dados[classe][i].marcos = structuredClone(h.marcos);
        else dados[classe][i] = { nome: h.nome, marcos: structuredClone(h.marcos), base: {} };
      });
    }
  }

  function configuracao(nome) {
    const classe = normalizarClasse(nome);
    if (!classe) return null;
    const fixas = Object.hasOwn(baseDados, classe) ? baseDados[classe].length : 0;
    return { arquetipo: arquetipo(classe), fixas, aliases: [...((regras.aliasesClasses || {})[classe] || [])], habilidades: (dados[classe] || []).map(({ nome: nomeHabilidade, marcos }) =>
      ({ nome: nomeHabilidade, marcos: structuredClone(marcos || {}) })) };
  }

  function salvarEdicao(nome, edicao) {
    const classe = normalizarClasse(nome);
    validarEdicao(classe, edicao);
    if (typeof localStorage === "undefined") throw new Error("O armazenamento local não está disponível.");
    const edicoes = lerEdicoes();
    edicoes[classe] = structuredClone(edicao);
    localStorage.setItem(chaveEdicoes, JSON.stringify(edicoes));
    atualizarEdicoes();
    if (typeof window !== "undefined") window.dispatchEvent(new Event("progressao-classes-alterada"));
  }

  const apiGithub = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/";

  // Lê um JSON do repositório (null se não existir) e devolve uma função que o grava com o sha lido.
  async function arquivoGithub(caminho, token, buscar) {
    const headers = { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28" };
    const url = apiGithub + caminho.split("/").map(encodeURIComponent).join("/");
    const resposta = await buscar(`${url}?ref=master`, { headers, cache: "no-store", redirect: "error" });
    let conteudo = null;
    let sha;
    if (resposta.status !== 404) {
      if (!resposta.ok) throw new Error(`Não foi possível consultar o GitHub (HTTP ${resposta.status}).`);
      const arquivo = await resposta.json();
      if (arquivo.type !== "file" || !/^[a-f0-9]{40}$/i.test(arquivo.sha) || arquivo.encoding !== "base64"
        || typeof arquivo.content !== "string") throw new Error(`O GitHub retornou um arquivo inválido (${caminho}).`);
      const bytes = Uint8Array.from(atob(arquivo.content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
      conteudo = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      sha = arquivo.sha;
    }
    const gravar = async (novo, mensagem) => {
      const bytes = new TextEncoder().encode(`${JSON.stringify(novo, null, 2)}\n`);
      let binario = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const gravado = await buscar(url, { method: "PUT", cache: "no-store", redirect: "error",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ message: mensagem, content: btoa(binario), branch: "master", ...(sha ? { sha } : {}) }) });
      if (!gravado.ok) throw new Error(`Não foi possível publicar ${caminho} no GitHub (HTTP ${gravado.status}). As alterações locais foram preservadas.`);
    };
    return { conteudo, gravar };
  }

  // Grava a edição local em rpg/progressao/<classe>.json (criando o arquivo se for nova) e move a classe de arquétipo em arquetipos.json.
  async function publicarEdicao(nome, token, confirmar, buscar = fetch) {
    const classe = normalizarClasse(nome);
    const edicao = lerEdicoes()[classe];
    if (!edicao) throw new Error("Não há edição local desta classe para publicar.");
    validarEdicao(classe, edicao);
    if (!token) throw new Error("Conecte um token do GitHub para publicar.");
    const arquivoClasse = await arquivoGithub(`rpg/progressao/${classe}.json`, token, buscar);
    const arquivoRegras = await arquivoGithub("rpg/progressao/arquetipos.json", token, buscar);
    const remotas = arquivoClasse.conteudo?.habilidades || [];
    const carregadas = Object.hasOwn(baseDados, classe) ? baseDados[classe] : [];
    const divergente = remotas.some((h, i) => !carregadas[i] || h.nome !== carregadas[i].nome
      || JSON.stringify(h.marcos || {}) !== JSON.stringify(carregadas[i].marcos || {}));
    if (divergente && !confirmar(`A progressão de ${nome} já foi alterada no GitHub. Substituí-la?`)) {
      throw new Error("Publicação cancelada; a edição local foi preservada.");
    }
    const novaClasse = { ...(arquivoClasse.conteudo || {}), classe: arquivoClasse.conteudo?.classe || classe,
      habilidades: edicao.habilidades.map((h) => ({ ...(remotas.find((r) => r.nome === h.nome) || {}), nome: h.nome, marcos: structuredClone(h.marcos) })) };
    const novasRegras = structuredClone(arquivoRegras.conteudo || { arquetipos: {}, aliasesClasses: {}, progressao: {} });
    novasRegras.arquetipos ||= {};
    for (const lista of Object.values(novasRegras.arquetipos)) {
      const indice = lista.map(normalizar).indexOf(classe);
      if (indice !== -1) lista.splice(indice, 1);
    }
    (novasRegras.arquetipos[edicao.arquetipo] ||= []).push(classe);
    if (edicao.aliases) {
      novasRegras.aliasesClasses ||= {};
      if (edicao.aliases.length) novasRegras.aliasesClasses[classe] = edicao.aliases.map(normalizar);
      else delete novasRegras.aliasesClasses[classe];
    }
    await arquivoClasse.gravar(novaClasse, `Atualizar progressão de ${classe}`);
    await arquivoRegras.gravar(novasRegras, `Atualizar arquétipo de ${classe}`);
    // Uma edição compartilhada antiga da mesma classe sobrescreveria o arquivo recém-publicado.
    if (typeof configuracoesMestre !== "undefined" && configuracoesMestre.obter().progresso[classe]) {
      await configuracoesMestre.publicar({ token, confirmar, buscar, alterar: (remoto) => { delete remoto.progresso[classe]; return remoto; } });
    }
    baseRegras.arquetipos = structuredClone(novasRegras.arquetipos);
    baseRegras.aliasesClasses = structuredClone(novasRegras.aliasesClasses || {});
    baseDados[classe] = edicao.habilidades.map((h, i) => ({ ...(carregadas[i] || { base: {} }), nome: h.nome, marcos: structuredClone(h.marcos) }));
    const locais = lerEdicoes();
    delete locais[classe];
    localStorage.setItem(chaveEdicoes, JSON.stringify(locais));
    atualizarEdicoes();
    window.dispatchEvent(new Event("progressao-classes-alterada"));
  }

  async function carregar(base = "../rpg/progressao/", baseHabilidades = `${base}../equipamentos/Habilidades/`) {
    const chave = `${base}|${baseHabilidades}`;
    if (!carregamentos.has(chave)) {
      const tarefa = (async () => {
        if (typeof configuracoesMestre !== "undefined") await configuracoesMestre.pronto();
        const ler = async (url, opcional) => {
          try {
            const resposta = await fetch(url);
            if (!resposta.ok) throw new Error(`Não foi possível carregar a progressão (${url}).`);
            return await resposta.json();
          } catch (erro) {
            // Classes listadas sem arquivo próprio e habilidades ainda não cadastradas não impedem o carregamento.
            if (opcional) return null;
            throw erro;
          }
        };
        const novasRegras = await ler(`${base}arquetipos.json`, false);
        const classes = (await Promise.all(classesCanonicas(novasRegras).map(async (classe) => {
          if ((novasRegras.semArquivo || []).includes(classe)) return null;
          const arquivo = await ler(`${base}${classe}.json`, true);
          if (!arquivo || !Array.isArray(arquivo.habilidades)) return null;
          const habilidades = await Promise.all(arquivo.habilidades.map(async (habilidade) => ({
            ...habilidade, base: await ler(`${baseHabilidades}${arquivoHabilidade(habilidade.nome)}.json`, true) || {}
          })));
          return { classe: arquivo.classe || classe, habilidades };
        }))).filter(Boolean);
        definir(novasRegras, classes);
      })();
      carregamentos.set(chave, tarefa);
      tarefa.catch(() => carregamentos.delete(chave));
    }
    return carregamentos.get(chave);
  }

  function normalizarClasse(nome) {
    const chave = normalizar(nome);
    const alias = Object.entries(regras.aliasesClasses || {}).find(([, nomes]) => nomes.includes(chave));
    return alias ? alias[0] : chave;
  }

  function registros(nome) {
    const chave = normalizarClasse(nome);
    return Object.prototype.hasOwnProperty.call(dados, chave) ? dados[chave] : null;
  }

  function arquetipo(nome) {
    const chave = normalizarClasse(nome);
    const arquetipos = regras.arquetipos || {};
    const buscar = (termo) => Object.keys(arquetipos).find((tipo) => arquetipos[tipo].includes(termo));
    return buscar(chave) || buscar(chave.split(" ")[0]) || null;
  }

  const focos = (classe, subclasse) => [classe, subclasse].map(arquetipo).filter(Boolean);
  const tabelaArquetipo = (foco) => (regras.progressao || {})[foco] || {};

  // Soma os modificadores de todas as tabelas até o nível informado.
  function somar(tabelas, nivel) {
    const limite = Number.isFinite(Number(nivel)) ? Number(nivel) : 0;
    const total = {};
    for (const tabela of tabelas) {
      for (const [marco, modificadores] of Object.entries(tabela || {})) {
        if (Number(marco) > limite) continue;
        for (const [chave, valor] of Object.entries(modificadores)) total[chave] = (total[chave] || 0) + Number(valor);
      }
    }
    return total;
  }

  function localizar(nome, classe, subclasse) {
    return [...(registros(classe) || []), ...(registros(subclasse) || [])]
      .find((entrada) => normalizar(entrada.nome) === normalizar(nome)) || null;
  }

  // Modificadores numéricos concedidos em cada marco: os da habilidade na classe/subclasse mais os dos arquétipos.
  function marcosDe(tabelaHabilidade, classe, subclasse) {
    const tabelas = [tabelaHabilidade, ...focos(classe, subclasse).map(tabelaArquetipo)];
    const marcos = [...new Set(tabelas.flatMap((tabela) => Object.keys(tabela)))].map(Number).sort((a, b) => a - b);
    return marcos.map((marco) => {
      const total = {};
      for (const tabela of tabelas) {
        for (const [chave, valor] of Object.entries(tabela[marco] || {})) total[chave] = (total[chave] || 0) + Number(valor);
      }
      return [marco, total];
    });
  }

  function obter(nome, classe = nome, subclasse = "") {
    const entradas = registros(nome);
    if (!entradas) return null;
    return entradas.map((entrada) => ({ nome: entrada.nome, marcos: marcosDe(entrada.marcos || {}, classe, subclasse) }));
  }

  function marcosHabilidade(nome, classe, subclasse) {
    const entrada = localizar(nome, classe, subclasse);
    return marcosDe(entrada ? entrada.marcos || {} : tabelaArquetipo("padrao"), classe, subclasse);
  }

  function combinar(destino, alteracoes) {
    for (const [chave, valor] of Object.entries(alteracoes)) {
      destino[chave] = valor && typeof valor === "object" && !Array.isArray(valor)
        ? { ...destino[chave], ...valor } : valor;
    }
    return destino;
  }

  function aplicar(resultado, total, custoAutomatico = true) {
    const valor = (chave) => total[chave] || 0;
    const dadosDano = Number(resultado.quantidadeDadosDano) > 0 && resultado.isDano;
    const dadosCura = Number(resultado.quantidadeDadosCura) > 0 && resultado.isCura;
    const testeConfigurado = (teste) => teste && (teste.teste || teste.atributo || teste.pericia)
      && Number(teste.dificuldade) > 0;
    const resistenciaEfeito = testeConfigurado(resultado.efeitos?.resistir);
    for (const [campo, ativo] of [["bonusDano", resultado.isDano], ["bonusCura", resultado.isCura],
      ["bonusArmadura", Number(resultado.bonusArmadura) > 0]]) {
      if (ativo) resultado[campo] = Number(resultado[campo] || 0) + valor(campo);
    }
    for (const [campo, ativo] of [["quantidadeDadosDano", dadosDano], ["quantidadeDadosCura", dadosCura]]) {
      if (ativo) resultado[campo] = Number(resultado[campo]) + valor(campo);
    }
    if (dadosCura && !resultado.tipoDadosCura) resultado.tipoDadosCura = resultado.tipoDados;
    for (const [campo, passos, ativo] of [["tipoDados", valor("passosTipoDados"), dadosDano],
      ["tipoDadosCura", valor("passosTipoDadosCura"), dadosCura]]) {
      const tipo = /^d(\d+)$/i.exec(resultado[campo] || "");
      if (ativo && tipo && Number(tipo[1]) <= 20) resultado[campo] = `d${Math.min(20, Number(tipo[1]) + passos * 2)}`;
    }
    for (const campo of ["bonusPericia", "bonusAtributo"]) {
      if (resultado[campo] && resultado[campo].nome) resultado[campo].bonus = Number(resultado[campo].bonus || 0) + valor(campo);
    }
    if (resistenciaEfeito) {
      resultado.efeitos.resistir = { ...resultado.efeitos.resistir,
        dificuldade: Number(resultado.efeitos.resistir.dificuldade) + valor("dificuldade") };
    } else if (testeConfigurado(resultado.resistencia)) {
      resultado.resistencia.dificuldade = Number(resultado.resistencia.dificuldade) + valor("dificuldade");
    }
    if (custoAutomatico) resultado.custo = calcularCustoPD(resultado, valor("custo"));
    else if (valor("custo") && resultado.custo !== "" && Number.isFinite(Number(resultado.custo)) && Number(resultado.custo) > 0) {
      resultado.custo = Math.max(1, Number(resultado.custo) + valor("custo"));
    }
    return resultado;
  }

  // Parte do objeto base da habilidade e soma, até o nível, os modificadores da classe/subclasse e dos arquétipos.
  // Habilidades sem entrada própria (criaturas, personalizadas) usam a progressão "padrao" de arquetipos.json.
  function habilidade(nome, classe, subclasse, nivel, detalhes, opcoes = {}) {
    const referencia = localizar(nome, classe, subclasse);
    if (!referencia && !detalhes) return null;
    const resultado = combinar(structuredClone(referencia ? referencia.base || {} : {}), detalhes || {});
    resultado.nome = nome;
    const tabelas = [referencia ? referencia.marcos || {} : tabelaArquetipo("padrao"),
      ...focos(classe, subclasse).map(tabelaArquetipo)];
    return aplicar(resultado, somar(tabelas, nivel), opcoes.custoAutomatico !== false);
  }

  const sinal = (valor) => `${valor < 0 ? "−" : "+"}${Math.abs(valor)}`;
  const plural = (valor, singular, mais) => (Math.abs(valor) === 1 ? singular : mais);
  const rotulos = {
    custo: (valor) => `${sinal(valor)} PD de custo`,
    bonusDano: (valor) => `${sinal(valor)} de dano`,
    bonusCura: (valor) => `${sinal(valor)} de cura`,
    bonusArmadura: (valor) => `${sinal(valor)} de armadura`,
    quantidadeDadosDano: (valor) => `${sinal(valor)} ${plural(valor, "dado", "dados")} de dano`,
    quantidadeDadosCura: (valor) => `${sinal(valor)} ${plural(valor, "dado", "dados")} de cura`,
    passosTipoDados: (valor) => `${sinal(valor)} ${plural(valor, "passo", "passos")} no tipo de dado`,
    passosTipoDadosCura: (valor) => `${sinal(valor)} ${plural(valor, "passo", "passos")} no dado de cura`,
    bonusPericia: (valor) => `${sinal(valor)} no bônus de perícia`,
    bonusAtributo: (valor) => `${sinal(valor)} no bônus de atributo`,
    dificuldade: (valor) => `${sinal(valor)} à dificuldade`
  };

  // Converte modificadores numéricos em textos curtos; a apresentação nunca depende de descrições nos JSONs.
  function descrever(modificadores) {
    return chaves.filter((chave) => Number(modificadores && modificadores[chave]))
      .map((chave) => rotulos[chave](Number(modificadores[chave])));
  }

  // Resume os valores efetivos (já com a progressão) de uma habilidade para exibição na ficha.
  function resumir(efetiva) {
    if (!efetiva) return [];
    const numero = (valor) => (valor === undefined || valor === null || valor === "" ? 0 : Number(valor)) || 0;
    const linhas = [];
    const custo = String(efetiva.custo ?? "").trim();
    if (custo !== "") linhas.push(numero(custo) > 0 ? `Custo ${numero(custo)} PD` : "Passiva");
    const rolagem = (rotulo, quantidade, tipo, bonus) => {
      const dadosTexto = numero(quantidade) > 0 && tipo ? `${numero(quantidade)}${tipo}` : "";
      const bonusTexto = numero(bonus) > 0 ? `+${numero(bonus)}` : "";
      if (dadosTexto || bonusTexto) linhas.push(`${rotulo} ${[dadosTexto, bonusTexto].filter(Boolean).join(" ")}`);
    };
    if (efetiva.isDano) rolagem("Dano", efetiva.quantidadeDadosDano, efetiva.tipoDados, efetiva.bonusDano);
    if (efetiva.isCura) rolagem("Cura", efetiva.quantidadeDadosCura, efetiva.tipoDadosCura || efetiva.tipoDados, efetiva.bonusCura);
    if (numero(efetiva.bonusArmadura) > 0) linhas.push(`Armadura +${numero(efetiva.bonusArmadura)}`);
    const resistencia = efetiva.resistencia;
    if (resistencia && String(resistencia.teste || "").trim() && numero(resistencia.dificuldade) > 0) {
      linhas.push(`Dificuldade ${numero(resistencia.dificuldade)}`);
    }
    for (const campo of ["bonusPericia", "bonusAtributo"]) {
      const bonus = efetiva[campo];
      if (bonus && bonus.nome && numero(bonus.bonus) > 0) linhas.push(`${bonus.nome} +${numero(bonus.bonus)}`);
    }
    return linhas;
  }

  if (typeof window !== "undefined") window.addEventListener("storage", (evento) => {
    if (evento.key === chaveEdicoes && baseRegras) {
      atualizarEdicoes();
      window.dispatchEvent(new Event("progressao-classes-alterada"));
    }
  });
  if (typeof configuracoesMestre !== "undefined") {
    configuracoesMestre.registrarValidador((dados) => {
      if (baseRegras) for (const [classe, edicao] of Object.entries(dados.progresso)) validarEdicao(classe, edicao);
    });
    configuracoesMestre.assinar(() => {
      if (baseRegras) {
        atualizarEdicoes();
        if (typeof window !== "undefined") window.dispatchEvent(new Event("progressao-classes-alterada"));
      }
    });
  }

  return { obter, marcosHabilidade, habilidade, arquetipo, definir, carregar, descrever, resumir, arquivoHabilidade, classesCanonicas,
    configuracao, salvarEdicao, publicarEdicao, camposEditaveis: [...chaves],
    PESOS_PD, avaliarPoder, calcularCustoPD, possuiPoderEstruturado };
})();

if (typeof module !== "undefined" && module.exports) {
  const fs = require("node:fs");
  const path = require("node:path");
  const raiz = path.join(__dirname, "..", "rpg");
  const ler = (arquivo) => {
    const caminho = path.join(raiz, arquivo);
    return fs.existsSync(caminho) ? JSON.parse(fs.readFileSync(caminho, "utf8")) : null;
  };
  const novasRegras = ler("progressao/arquetipos.json");
  progressaoClasses.definir(novasRegras, progressaoClasses.classesCanonicas(novasRegras).map((classe) => {
    const arquivo = ler(`progressao/${classe}.json`);
    if (!arquivo) return null;
    return { classe: arquivo.classe || classe, habilidades: arquivo.habilidades.map((habilidade) => ({
      ...habilidade, base: ler(`equipamentos/Habilidades/${progressaoClasses.arquivoHabilidade(habilidade.nome)}.json`) || {}
    })) };
  }).filter(Boolean));
  module.exports = progressaoClasses;
}
