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

  let remotas = {};
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/progressao/personalizadas.json";

  function definir(novasRegras, classes, personalizadas = {}) {
    remotas = personalizadas;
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
    const personalizadas = await ler("personalizadas").catch(() => ({}));
    definir(novasRegras, await Promise.all(indice.classes.map(ler)), personalizadas);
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

  const chaveArmazenamento = "progressaoPersonalizada";
  const armazenamento = () => (typeof localStorage === "undefined" ? null : localStorage);

  function locais() {
    try {
      const salvo = JSON.parse(armazenamento()?.getItem(chaveArmazenamento) || "{}");
      return salvo && typeof salvo === "object" && !Array.isArray(salvo) ? salvo : {};
    } catch {
      return {};
    }
  }

  // Alterações locais ainda não publicadas prevalecem sobre o que está no repositório.
  const personalizacoes = () => ({ ...remotas, ...locais() });

  function personalizacao(nome) {
    const todas = personalizacoes();
    const chave = normalizarClasse(nome);
    return Object.prototype.hasOwnProperty.call(todas, chave) ? todas[chave] : null;
  }

  // Salvar null (ou algo vazio) restaura a progressão e o arquétipo padrão.
  function personalizar(nome, valor) {
    const todas = locais();
    const chave = normalizarClasse(nome);
    todas[chave] = valor && (valor.arquetipo || (valor.habilidades || []).length) ? valor : null;
    armazenamento()?.setItem(chaveArmazenamento, JSON.stringify(todas));
  }

  // Traz o personalizadas.json mais recente do GitHub e publica as alterações locais pendentes
  // (todas, ou só as chaves informadas). Entradas locais nulas removem a personalização remota.
  async function sincronizar(token, buscar = fetch, chaves = null) {
    if (!token) throw new Error("Conecte seu token do GitHub para sincronizar a progressão.");
    const cabecalhos = { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28" };
    const resposta = await buscar(`${api}?ref=master`, { cache: "no-store", headers: cabecalhos });
    let sha;
    let remoto = {};
    if (resposta.ok) {
      const arquivo = await resposta.json();
      sha = arquivo.sha;
      const bytes = Uint8Array.from(atob(arquivo.content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
      remoto = JSON.parse(new TextDecoder().decode(bytes));
    } else if (resposta.status !== 404) {
      throw new Error(`O GitHub respondeu HTTP ${resposta.status}. Confira a permissão de escrita no repositório.`);
    }
    const local = locais();
    const atual = { ...remoto };
    const pendentes = Object.keys(local).filter((chave) => !chaves || chaves.includes(chave));
    pendentes.forEach((chave) => {
      if (local[chave]) atual[chave] = local[chave];
      else delete atual[chave];
    });
    if (JSON.stringify(atual) !== JSON.stringify(remoto)) {
      const texto = new TextEncoder().encode(`${JSON.stringify(atual, null, 2)}\n`);
      let binario = "";
      texto.forEach((byte) => { binario += String.fromCharCode(byte); });
      const envio = await buscar(api, {
        method: "PUT",
        headers: { ...cabecalhos, "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Atualizar rpg/progressao/personalizadas.json", content: btoa(binario), branch: "master", ...(sha ? { sha } : {}) })
      });
      if (!envio.ok) throw new Error(`O GitHub respondeu HTTP ${envio.status}. Confira a permissão de escrita no repositório.`);
    }
    remotas = atual;
    pendentes.forEach((chave) => delete local[chave]);
    armazenamento()?.setItem(chaveArmazenamento, JSON.stringify(local));
    return { publicadas: pendentes.length };
  }

  const publicar = (nome, token, buscar) => sincronizar(token, buscar, [normalizarClasse(nome)]);

  function arquetipo(nome) {
    const personalizada = personalizacao(nome);
    if (personalizada && personalizada.arquetipo) return arquetipos[personalizada.arquetipo] ? personalizada.arquetipo : null;
    const chave = normalizarClasse(nome);
    const buscar = (termo) => Object.keys(arquetipos).find((tipo) => arquetipos[tipo].includes(termo));
    return buscar(chave) || buscar(chave.split(" ")[0]) || null;
  }


  function focos(classe, subclasse) {
    return [classe, subclasse].map(arquetipo).filter(Boolean);
  }

  function obter(nome, classe = nome, subclasse = "") {
    const selecionados = focos(classe, subclasse);
    const personalizada = personalizacao(nome);
    if (personalizada && (personalizada.habilidades || []).length) {
      return personalizada.habilidades.map((entrada) => ({
        nome: entrada.nome,
        marcos: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((marco) => [
          marco,
          [(entrada.marcos || {})[marco], ...selecionados.map((foco) => efeitosArquetipo[foco][marco])].filter(Boolean).join(" ")
        ]).filter(([, texto]) => texto)
      }));
    }
    const entradas = registros(nome);
    if (!entradas) return null;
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

  return { obter, habilidade, arquetipo, definir, carregar, personalizacao, publicar, sincronizar, personalizar, arquetiposDisponiveis: () => Object.keys(arquetipos) };
})();

if (typeof module !== "undefined" && module.exports) {
  const fs = require("node:fs");
  const path = require("node:path");
  const ler = (arquivo) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "rpg", "progressao", `${arquivo}.json`), "utf8"));
  progressaoClasses.definir(ler("regras"), ler("indice").classes.map(ler), ler("personalizadas"));
  module.exports = progressaoClasses;
}
