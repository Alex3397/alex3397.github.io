const solo = (() => {
  const chave = "solo-local-v1";
  const chances = {
    "quase-impossivel": { nome: "Quase impossível", limite: 4 },
    "improvavel": { nome: "Improvável", limite: 8 },
    "cinquenta": { nome: "50/50", limite: 10 },
    "provavel": { nome: "Provável", limite: 12 },
    "quase-certo": { nome: "Quase certo", limite: 16 }
  };
  const listas = ["fios", "npcs", "locais"];
  const maxEntradas = 2000;
  const maxLista = 200;

  const dado = (lados, rng = Math.random) => Math.min(lados, Math.floor(rng() * lados) + 1);

  function oraculo(chance, rng = Math.random) {
    if (!Object.hasOwn(chances, chance)) throw new Error("Chance inválida.");
    const d20 = dado(20, rng);
    const d6 = dado(6, rng);
    const sim = d20 <= chances[chance].limite;
    const nuance = d6 <= 2 ? "e…" : d6 >= 5 ? "mas…" : "";
    const texto = `${sim ? "Sim" : "Não"}${nuance ? `, ${nuance}` : ""}`;
    return { chance, d20, d6, sim, nuance, texto };
  }

  function limitarCaos(fator) {
    return Math.max(1, Math.min(9, Math.trunc(fator)));
  }

  function testarCaos(fator, rng = Math.random) {
    const d10 = dado(10, rng);
    if (d10 > limitarCaos(fator)) return { d10, tipo: "normal", texto: "Cena normal" };
    return d10 % 2
      ? { d10, tipo: "alterada", texto: "Cena alterada: mude um elemento importante" }
      : { d10, tipo: "interrompida", texto: "Cena interrompida: um novo evento acontece" };
  }

  function rolarTabela(tabela, rng = Math.random) {
    if (!tabela || typeof tabela.id !== "string") throw new Error("Tabela inválida.");
    const sortear = (lista) => {
      if (!Array.isArray(lista) || !lista.length) throw new Error("Tabela sem entradas.");
      const indice = dado(lista.length, rng);
      return { indice, texto: lista[indice - 1] };
    };
    if (tabela.colunas) {
      const resultados = Object.entries(tabela.colunas).map(([coluna, lista]) => ({ coluna, ...sortear(lista) }));
      return { tabela: tabela.id, nome: tabela.nome, resultados, texto: resultados.map((r) => `${r.coluna}: ${r.texto}`).join(" · ") };
    }
    const resultado = sortear(tabela.entradas);
    return { tabela: tabela.id, nome: tabela.nome, resultados: [resultado], texto: resultado.texto };
  }

  function novoEstado() {
    return { versao: 1, caos: 5, cena: 1, titulo: "", objetivo: "", entradas: [], fios: [], npcs: [], locais: [] };
  }

  function validar(estado) {
    if (!estado || estado.versao !== 1 || !Number.isSafeInteger(estado.caos) || estado.caos < 1 || estado.caos > 9
      || !Number.isSafeInteger(estado.cena) || estado.cena < 1
      || typeof estado.titulo !== "string" || typeof estado.objetivo !== "string"
      || !Array.isArray(estado.entradas) || estado.entradas.length > maxEntradas
      || estado.entradas.some((e) => !e || typeof e.tipo !== "string" || typeof e.texto !== "string"
        || !Number.isSafeInteger(e.cena) || e.cena < 1)
      || listas.some((l) => !Array.isArray(estado[l]) || estado[l].length > maxLista
        || estado[l].some((item) => typeof item !== "string"))) {
      throw new Error("Os dados do modo solo são inválidos.");
    }
    return estado;
  }

  function registrar(estado, tipo, texto) {
    validar(estado);
    const limpo = String(texto).trim();
    if (!limpo) return estado;
    return { ...estado, entradas: [...estado.entradas, { cena: estado.cena, tipo, texto: limpo }].slice(-maxEntradas) };
  }

  function adicionarItem(estado, lista, texto) {
    validar(estado);
    if (!listas.includes(lista)) throw new Error("Lista inválida.");
    const limpo = String(texto).trim();
    if (!limpo || estado[lista].includes(limpo) || estado[lista].length >= maxLista) return estado;
    return { ...estado, [lista]: [...estado[lista], limpo] };
  }

  function removerItem(estado, lista, indice) {
    validar(estado);
    if (!listas.includes(lista)) throw new Error("Lista inválida.");
    return { ...estado, [lista]: estado[lista].filter((_, i) => i !== indice) };
  }

  function encerrarCena(estado, manteveControle) {
    validar(estado);
    const caos = limitarCaos(estado.caos + (manteveControle ? -1 : 1));
    const registro = registrar(estado, "fim", `Fim da cena ${estado.cena}. Controle ${manteveControle ? "mantido" : "perdido"}; Fator de Caos ${caos}.`);
    return { ...registro, caos, cena: estado.cena + 1 };
  }

  const rotulos = { oraculo: "Oráculo", tabela: "Tabela", teste: "Teste", caos: "Caos", nota: "Nota", fim: "Fim de cena" };

  function paraMarkdown(estado) {
    validar(estado);
    const linhas = [`# ${estado.titulo || "Diário do modo solo"}`, ""];
    if (estado.objetivo) linhas.push(`**Objetivo:** ${estado.objetivo}`, "");
    linhas.push(`**Fator de Caos:** ${estado.caos}`, "");
    const cenas = [...new Set(estado.entradas.map((e) => e.cena))];
    for (const cena of cenas) {
      linhas.push(`### Cena ${cena}`);
      for (const e of estado.entradas.filter((x) => x.cena === cena)) linhas.push(`- **${rotulos[e.tipo] || e.tipo}:** ${e.texto}`);
      linhas.push("");
    }
    const titulos = { fios: "Fios da trama", npcs: "NPCs", locais: "Locais" };
    for (const lista of listas) {
      if (!estado[lista].length) continue;
      linhas.push(`## ${titulos[lista]}`, ...estado[lista].map((i) => `- ${i}`), "");
    }
    return linhas.join("\n");
  }

  return { chave, chances, oraculo, testarCaos, rolarTabela, novoEstado, validar, registrar,
    adicionarItem, removerItem, encerrarCena, paraMarkdown };
})();

if (typeof module !== "undefined" && module.exports) module.exports = solo;
