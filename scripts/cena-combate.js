// A cena de combate guarda o combate hexagonal do modo solo (combate-solo.js) junto com o cenário escolhido.
const cenaCombate = (() => {
  const chave = "cena-combate-local-v3";
  const combate = typeof module !== "undefined" && module.exports ? require("./combate-solo.js") : combateSolo;
  const terrenos = {
    grama: "Planície", floresta: "Floresta", terra: "Terra", areia: "Deserto",
    rocha: "Montanha", agua: "Água", neve: "Neve", pantano: "Pântano",
    ruinas: "Ruínas", asfalto: "Asfalto futurista", metal: "Piso metálico",
    neon: "Cidade neon", laboratorio: "Piso de laboratório"
  };
  const terrenosNaturais = ["grama", "floresta", "terra", "areia", "rocha", "agua", "neve", "pantano"];
  const larguraMinima = 36;
  const alturaMinima = 18;

  function terrenoEm(c, x, y, terrenosPorCasa) {
    const pintado = terrenosPorCasa ? terrenosPorCasa.get(`${x},${y}`) : (c.terrenos || []).find((t) => t.x === x && t.y === y);
    if (pintado) return pintado.tipo;
    const blocoX = Math.floor(x / 4);
    const blocoY = Math.floor(y / 4);
    let sorteio = Math.imul(blocoX + 1, 0x45d9f3b) ^ Math.imul(blocoY + 1, 0x27d4eb2d) ^ (c.sementeTerreno || 0);
    sorteio = Math.imul(sorteio ^ (sorteio >>> 16), 0x7feb352d);
    sorteio = Math.imul(sorteio ^ (sorteio >>> 15), 0x846ca68b);
    return terrenosNaturais[((sorteio ^ (sorteio >>> 16)) >>> 0) % terrenosNaturais.length];
  }

  function sortearRituais(rng = Math.random) {
    const opcoes = Array.from({ length: 33 }, (_, i) => i + 1);
    return Array.from({ length: 5 }, () => opcoes.splice(Math.floor(rng() * opcoes.length), 1)[0]);
  }

  function pintarTerreno(c, x, y, tipo, tamanho) {
    combate.validar(c);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= combate.largura || y >= combate.altura
      || !["livre", ...combate.tiposObstaculo, ...Object.keys(terrenos)].includes(tipo)) throw new Error("Terreno ou posição inválidos.");
    if (Object.hasOwn(terrenos, tipo)) {
      const pintados = (c.terrenos || []).filter((t) => t.x !== x || t.y !== y);
      return { ...c, terrenos: [...pintados, { x, y, tipo }] };
    }
    if (tipo === "parede" && combate.ocupanteEm(c, x, y)) {
      throw new Error("Não é possível colocar uma parede sobre um combatente.");
    }
    if (["parede", "cobertura"].includes(tipo) && tamanho !== undefined && ![0.5, 1, 2, 3, 4].includes(tamanho)) {
      throw new Error("Tamanho de obstáculo inválido.");
    }
    const obstaculos = (c.obstaculos || []).filter((o) => o.x !== x || o.y !== y);
    if (tipo !== "livre") obstaculos.push({ x, y, tipo, ...(["parede", "cobertura"].includes(tipo) && tamanho !== undefined ? { tamanho } : {}) });
    return combate.validar({ ...c, obstaculos });
  }

  function ampliarGrade(grade, proporcao) {
    if (!gradeValida(grade)) throw new Error("As dimensões do mapa são inválidas.");
    if (!Number.isFinite(proporcao) || proporcao < 0) throw new Error("Proporção do mapa inválida.");
    const altura = Math.max(alturaMinima, grade.altura);
    const largura = Math.max(larguraMinima, grade.largura, Math.ceil((altura * 0.866 + 0.289) * proporcao - 0.5));
    if (!Number.isSafeInteger(largura)) throw new Error("As dimensões do mapa são inválidas.");
    return { largura, altura };
  }

  function gradeParaParticipantes(quantidade, proporcao = 0) {
    if (!Number.isSafeInteger(quantidade) || quantidade < 0 || quantidade > combate.maxCombatentes) throw new Error("Quantidade de participantes inválida.");
    const adicionais = Math.max(0, quantidade - 12);
    return ampliarGrade({
      largura: larguraMinima + Math.ceil(adicionais / 4),
      altura: alturaMinima + Math.ceil(adicionais / 7)
    }, proporcao);
  }

  // Os mínimos antigos continuam válidos para permitir a abertura de batalhas salvas.
  const gradeValida = (grade) => Boolean(grade) && Number.isSafeInteger(grade.largura) && grade.largura >= 16
    && Number.isSafeInteger(grade.altura) && grade.altura >= 12;

  function configurarGrade(grade = { largura: larguraMinima, altura: alturaMinima }) {
    if (!gradeValida(grade)) throw new Error("As dimensões do mapa são inválidas.");
    combate.definirGrade(grade.largura, grade.altura);
  }

  function validar(cena) {
    if (!cena || cena.versao !== 3 || typeof cena.cenario !== "string"
      || (cena.ia !== undefined && typeof cena.ia !== "boolean")
      || (cena.observador !== undefined && typeof cena.observador !== "boolean")
      || (cena.equipes !== undefined && (!Array.isArray(cena.equipes) || cena.equipes.length < 2 || cena.equipes.length > combate.maxCombatentes
        || cena.equipes[0] !== "Aliados" || cena.equipes[1] !== "Inimigos"
        || cena.equipes.some((nome) => typeof nome !== "string" || !nome.trim() || nome.length > 60)
        || new Set(cena.equipes.map((nome) => nome.trim().toLocaleLowerCase("pt-BR"))).size !== cena.equipes.length))
      || (cena.rituais !== undefined && (!Array.isArray(cena.rituais) || cena.rituais.length !== 5
        || cena.rituais.some((n) => !Number.isInteger(n) || n < 1 || n > 33)))
      || (cena.grade !== undefined && !gradeValida(cena.grade))) throw new Error("Os dados da batalha local são inválidos.");
    combate.validar(cena.combate);
    if (cena.combate.combatentes.some((x) => x.equipe && (!cena.equipes || Number(x.equipe.slice(7)) > cena.equipes.length))) {
      throw new Error("A equipe de um participante não existe nesta batalha.");
    }
    if (cena.combate.sementeTerreno !== undefined && (!Number.isSafeInteger(cena.combate.sementeTerreno)
      || cena.combate.sementeTerreno < 0 || cena.combate.sementeTerreno > 0xffffffff)) throw new Error("A semente dos terrenos é inválida.");
    const pintados = cena.combate.terrenos;
    if (pintados !== undefined && (!Array.isArray(pintados) || pintados.length > combate.largura * combate.altura
      || pintados.some((t) => !t || !Number.isInteger(t.x) || !Number.isInteger(t.y)
        || t.x < 0 || t.y < 0 || t.x >= combate.largura || t.y >= combate.altura || !Object.hasOwn(terrenos, t.tipo))
      || new Set(pintados.map((t) => `${t.x},${t.y}`)).size !== pintados.length)) {
      throw new Error("Os terrenos da batalha são inválidos.");
    }
    return cena;
  }

  return { chave, validar, sortearRituais, pintarTerreno, terrenos, terrenoEm, gradeParaParticipantes, ampliarGrade, configurarGrade };
})();

if (typeof module !== "undefined" && module.exports) module.exports = cenaCombate;
