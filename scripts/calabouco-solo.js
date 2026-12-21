// Calabouço jogável no mapa do modo solo (as ruínas do mundo): o resultado do gerador de calabouços vira um estado salvo no diário,
// com salas reveladas aos poucos, portas trancadas, chaves e salas que precisam ser resolvidas antes de avançar.
const calaboucoSolo = (() => {
  const nucleo = typeof module !== "undefined" && module.exports ? require("./solo.js") : solo;
  const nomesTipo = { entrada: "Entrada", combate: "Combate", chefe: "Chefe", armadilha: "Armadilha", enigma: "Enigma", tesouro: "Tesouro", descanso: "Descanso", sonho: "Sonho", vazia: "Vazia" };
  const rotulo = (sala) => nomesTipo[sala.tipo] || sala.tipo;
  const ehPar = (a, b, [x, y]) => (a === x && b === y) || (a === y && b === x);
  const exigeResolver = (sala) => ["combate", "chefe", "armadilha", "enigma"].includes(sala.tipo);

  const salaAtual = (c) => c.salas.find((s) => s.n === c.atual);
  const trancada = (c, a, b) => c.trancadas.some((p) => ehPar(a, b, p)) && !c.coletadas.some((p) => ehPar(a, b, p));

  // Só aparecem as salas já visitadas e as que se ligam a elas.
  function visiveis(c) {
    const visitadas = c.salas.filter((s) => s.visitada);
    return c.salas.filter((s) => s.visitada || visitadas.some((v) => v.portas.includes(s.n)));
  }

  function abrir(estado, resultado, { nome, semente, nivel = 5 } = {}) {
    nucleo.validar(estado);
    if (estado.calabouco) throw new Error("Já há um calabouço aberto; saia dele antes de entrar em outro.");
    if (!resultado || !Array.isArray(resultado.salas) || resultado.salas.length < 2) throw new Error("O calabouço gerado é inválido.");
    const minX = Math.min(...resultado.salas.map((s) => s.x));
    const minY = Math.min(...resultado.salas.map((s) => s.y));
    const salas = resultado.salas.map((s) => {
      const tipo = s.numero === 1 ? "entrada" : s.chefe ? "chefe" : s.tipo;
      return { n: s.numero, x: s.x - minX, y: s.y - minY, portas: [...s.portas], tipo, visitada: s.numero === 1, resolvida: s.numero === 1 || !exigeResolver({ tipo }) && tipo !== "tesouro",
        chaves: (s.chaves || []).map((p) => [...p]), texto: `${s.ambiente || ""} ${s.conteudo || ""}`.trim().slice(0, 700) };
    });
    const calabouco = {
      nome: String(nome || resultado.titulo || "Calabouço").slice(0, 120), tema: String(resultado.titulo || "").slice(0, 120), salas,
      trancadas: (resultado.trancadas || []).map((p) => [...p]), coletadas: [], atual: 1, concluido: false, semente: Number(semente) >>> 0 || 1,
      nivel: Math.max(1, Math.trunc(Number(nivel)) || 1), itens: (resultado.itens || []).slice(0, 20).map(({ tipo, item }) => ({ tipo, item })), localAnterior: estado.local || ""
    };
    let novo = nucleo.definirLocal({ ...estado, calabouco }, calabouco.nome);
    novo = nucleo.registrar(novo, "calabouco", `Entrou em ${calabouco.nome}: ${salas.length} salas. ${salas[0].texto}`);
    nucleo.validar(novo);
    return novo;
  }

  function mover(estado, numero) {
    nucleo.validar(estado);
    const c = estado.calabouco;
    if (!c) throw new Error("Não há calabouço aberto.");
    const aqui = salaAtual(c);
    const destino = c.salas.find((s) => s.n === numero);
    if (!destino || !aqui.portas.includes(numero)) throw new Error("Não há porta daqui para essa sala.");
    if (trancada(c, aqui.n, numero)) throw new Error("A porta está trancada: procure a chave em outra sala.");
    if (!destino.visitada && exigeResolver(aqui) && !aqui.resolvida) throw new Error("Resolva esta sala antes de avançar (ou recue para uma sala já visitada).");
    const salas = c.salas.map((s) => (s.n === numero ? { ...s, visitada: true } : s));
    let novo = { ...estado, calabouco: { ...c, salas, atual: numero } };
    if (!destino.visitada) novo = nucleo.registrar(novo, "calabouco", `Sala ${numero} (${rotulo(destino)}): ${destino.texto}`);
    nucleo.validar(novo);
    return novo;
  }

  // Marca a sala atual como resolvida: recolhe as chaves dela e, se for o chefe, conclui o calabouço.
  function resolver(estado) {
    nucleo.validar(estado);
    const c = estado.calabouco;
    if (!c) throw new Error("Não há calabouço aberto.");
    const aqui = salaAtual(c);
    if (aqui.resolvida) throw new Error("Esta sala já foi resolvida.");
    const coletadas = [...c.coletadas, ...aqui.chaves.filter((p) => !c.coletadas.some((q) => ehPar(p[0], p[1], q)))];
    const salas = c.salas.map((s) => (s.n === aqui.n ? { ...s, resolvida: true } : s));
    const concluido = c.concluido || aqui.tipo === "chefe";
    let novo = { ...estado, calabouco: { ...c, salas, coletadas, concluido } };
    const chaves = aqui.chaves.length ? ` Chave(s) recolhida(s): portas ${aqui.chaves.map(([a, b]) => `${a}–${b}`).join(", ")}.` : "";
    novo = nucleo.registrar(novo, "calabouco", `Sala ${aqui.n} (${rotulo(aqui)}) resolvida.${chaves}${concluido && !c.concluido ? " O chefe caiu: o calabouço está concluído." : ""}`);
    if (concluido && !c.concluido) novo = nucleo.registrarMarco(novo, `Calabouço concluído: ${c.nome}.`);
    nucleo.validar(novo);
    return novo;
  }

  // Sai pela entrada (ou de qualquer sala depois de concluído) e devolve os itens do calabouço se ele foi concluído.
  function sair(estado) {
    nucleo.validar(estado);
    const c = estado.calabouco;
    if (!c) throw new Error("Não há calabouço aberto.");
    if (c.atual !== 1 && !c.concluido) throw new Error("Volte até a entrada para sair.");
    const { calabouco, ...resto } = estado;
    const novo = nucleo.registrar(nucleo.definirLocal(resto, c.localAnterior), "calabouco", `Saiu de ${c.nome}${c.concluido ? " depois de concluí-lo" : " sem concluí-lo"}.`);
    return { estado: novo, itens: c.concluido ? c.itens : [] };
  }

  // Dados do mapa para desenhar/exportar: salas visíveis, ligações entre elas e as portas ainda trancadas.
  function mapaVisitado(c) {
    const vis = visiveis(c);
    const numeros = new Set(vis.map((s) => s.n));
    const ligacoes = [];
    for (const s of vis) for (const p of s.portas) {
      if (s.n < p && numeros.has(p) && (s.visitada || c.salas.find((o) => o.n === p).visitada)) ligacoes.push({ de: s.n, para: p, trancada: trancada(c, s.n, p) });
    }
    return { salas: vis.map(({ n, x, y, tipo, visitada, resolvida }) => ({ n, x, y, tipo, visitada, resolvida, atual: n === c.atual })), ligacoes,
      visitadas: vis.filter((s) => s.visitada).length, total: c.salas.length };
  }

  const resumo = (c) => `${c.nome}: sala ${c.atual} (${rotulo(salaAtual(c))}) · ${c.salas.filter((s) => s.resolvida).length}/${c.salas.length} resolvidas · ${c.salas.filter((s) => s.visitada).length} visitadas${c.concluido ? " · concluído" : ""}`;

  return { abrir, mover, resolver, sair, salaAtual, visiveis, mapaVisitado, trancada, exigeResolver, resumo, rotulo };
})();

if (typeof module !== "undefined" && module.exports) module.exports = calaboucoSolo;
