const progressaoClasses = (() => {
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // Os dados vêm de rpg/progressao/*.json (indice.json, regras.json e um arquivo por classe).
  const dados = {};
  let regras = { arquetipos: {}, efeitosArquetipo: {}, descricoesMarcos: {}, efeitosHabilidade: {}, aliasesClasses: {},
    graus: { bonusFixo: [0], bonusTeste: [0], bonusDificuldade: [0], bonusDados: [0], passosDado: [0] } };
  let arquetipos = regras.arquetipos;
  let efeitos = regras.efeitosHabilidade;
  let descricoesMarcos = regras.descricoesMarcos;
  let efeitosArquetipo = regras.efeitosArquetipo;

  function definir(novasRegras, classes) {
    regras = novasRegras;
    ({ arquetipos, efeitosArquetipo, descricoesMarcos } = regras);
    efeitos = regras.efeitosHabilidade;
    Object.keys(dados).forEach((chave) => delete dados[chave]);
    classes.forEach(({ classe, subclasses }) => { dados[classe] = subclasses; });
  }

  async function carregar(base = "../rpg/progressao/") {
    const ler = async (arquivo) => {
      const resposta = await fetch(`${base}${arquivo}.json`);
      if (!resposta.ok) throw new Error(`Não foi possível carregar a progressão (${arquivo}).`);
      return resposta.json();
    };
    const [novasRegras, indice] = await Promise.all([ler("regras"), ler("indice")]);
    definir(novasRegras, await Promise.all(indice.classes.map(ler)));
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
    const buscar = (termo) => Object.keys(arquetipos).find((tipo) => arquetipos[tipo].includes(termo));
    return buscar(chave) || buscar(chave.split(" ")[0]) || null;
  }


  function focos(classe, subclasse) {
    return [classe, subclasse].map(arquetipo).filter(Boolean);
  }

  function obter(nome, classe = nome, subclasse = "") {
    const entradas = registros(nome);
    if (!entradas) return null;
    const selecionados = focos(classe, subclasse);
    return entradas.map((entrada) => ({
      ...entrada,
      marcos: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((marco) => [
        marco,
        [descricoesMarcos[marco], ...selecionados.map((foco) => efeitosArquetipo[foco][marco]).filter(Boolean),
          (efeitos[normalizar(entrada.nome)] || {})[marco]].filter(Boolean).join(" ")
      ])
    }));
  }

  function combinar(destino, alteracoes) {
    for (const [chave, valor] of Object.entries(alteracoes)) {
      destino[chave] = valor && typeof valor === "object" && !Array.isArray(valor)
        ? { ...destino[chave], ...valor } : valor;
    }
    return destino;
  }

  function habilidade(nome, classe, subclasse, nivel, detalhes) {
    const referencia = [...(registros(classe) || []), ...(registros(subclasse) || [])]
      .find((entrada) => normalizar(entrada.nome) === normalizar(nome));
    if (!referencia && !detalhes) return null;
    const resultado = combinar(structuredClone(referencia ? referencia.base : {}), detalhes || {});
    resultado.nome = nome;
    const grau = Math.min(10, Math.max(0, Math.floor(Number(nivel) / 10)));
    const { bonusFixo: fixos, bonusTeste: testes, bonusDificuldade: dificuldades, bonusDados: quantidades, passosDado } = regras.graus;
    const bonusFixo = fixos[grau] || 0;
    const bonusTeste = testes[grau] || 0;
    const bonusDificuldade = dificuldades[grau] || 0;
    const bonusDados = quantidades[grau] || 0;
    const passos = passosDado[grau] || 0;
    const temArmadura = Number(resultado.bonusArmadura) > 0;
    const temResistencia = resultado.resistencia && String(resultado.resistencia.teste || "").trim()
      && resultado.resistencia.dificuldade !== undefined && resultado.resistencia.dificuldade !== "";
    for (const [campo, ativo] of [["bonusDano", resultado.isDano], ["bonusCura", resultado.isCura],
      ["bonusArmadura", temArmadura]]) {
      if (ativo) resultado[campo] = Number(resultado[campo] || 0) + bonusFixo;
    }
    for (const [campo, ativo] of [["quantidadeDadosDano", resultado.isDano], ["quantidadeDadosCura", resultado.isCura]]) {
      if (ativo && Number(resultado[campo]) > 0) resultado[campo] = Number(resultado[campo]) + bonusDados;
    }
    for (const campo of ["tipoDados", "tipoDadosCura"]) {
      const tipo = /^d(\d+)$/i.exec(resultado[campo] || "");
      if (tipo && Number(tipo[1]) <= 20) resultado[campo] = `d${Math.min(20, Number(tipo[1]) + passos * 2)}`;
    }
    for (const campo of ["bonusPericia", "bonusAtributo"]) {
      if (resultado[campo] && resultado[campo].nome) resultado[campo].bonus = Number(resultado[campo].bonus || 0) + bonusTeste;
    }
    if (temResistencia) {
      resultado.resistencia.dificuldade = Number(resultado.resistencia.dificuldade) + bonusDificuldade;
    }
    for (const foco of focos(classe, subclasse)) {
      if (grau >= 1 && foco === "marcial" && resultado.isDano) resultado.bonusDano += 2;
      if (grau >= 1 && foco === "mistico" && temResistencia) {
        resultado.resistencia.dificuldade += 2;
      }
      if (grau >= 1 && foco === "suporte") {
        if (resultado.isCura) resultado.bonusCura += 2;
        if (temArmadura) resultado.bonusArmadura += 2;
      }
      if (grau >= 3 && foco === "marcial" && Number(resultado.custo) >= 2) resultado.custo = Number(resultado.custo) - 1;
    }
    return resultado;
  }

  return { obter, habilidade, arquetipo, definir, carregar };
})();

if (typeof module !== "undefined" && module.exports) {
  const fs = require("node:fs");
  const path = require("node:path");
  const ler = (arquivo) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "rpg", "progressao", `${arquivo}.json`), "utf8"));
  progressaoClasses.definir(ler("regras"), ler("indice").classes.map(ler));
  module.exports = progressaoClasses;
}
