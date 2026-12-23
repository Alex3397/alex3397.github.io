const test = require("node:test");
const assert = require("node:assert/strict");
const cena = require("./cena-combate.js");
const combateSolo = require("./combate-solo.js");

const combate = combateSolo.iniciar({
  jogador: { nome: "Heroína", nivel: 1, vida: 10, vidaMaxima: 10, defesa: 0, iniciativa: 5 },
  inimigos: [{ nome: "Vigia", nivel: 1, vida: 8, vidaMaxima: 8, defesa: 0, iniciativa: 3 }]
});

test("aceita uma cena com combate hexagonal válido", () => {
  const salva = { versao: 3, cenario: "", combate };
  assert.equal(cena.validar(salva), salva);
});

test("sorteia cinco rituais distintos e valida os rituais salvos", () => {
  const rituais = cena.sortearRituais(() => 0);
  assert.equal(new Set(rituais).size, 5);
  assert.doesNotThrow(() => cena.validar({ versao: 3, cenario: "", combate, rituais }));
  assert.throws(() => cena.validar({ versao: 3, cenario: "", combate, rituais: [1, 2, 3, 4, 34] }), /inválidos/);
});

test("pincel altera obstáculos e impede parede sobre unidade viva", () => {
  combateSolo.definirGrade(16, 12);
  try {
    const pintada = cena.pintarTerreno(combate, 4, 4, "dificil");
    assert.equal(combateSolo.obstaculoEm(pintada, 4, 4), "dificil");
    assert.equal(combateSolo.obstaculoEm(cena.pintarTerreno(pintada, 4, 4, "livre"), 4, 4), null);
    const personagem = combate.combatentes.find((x) => x.id === "jogador");
    assert.throws(() => cena.pintarTerreno(combate, personagem.x, personagem.y, "parede"), /combatente/);
    assert.throws(() => cena.pintarTerreno(combate, -1, 0, "parede"), /inválidos/);
  } finally { combateSolo.definirGrade(10, 8); }
});

test("pincel preserva e valida tamanho de paredes", () => {
  const pintada = cena.pintarTerreno(combate, 4, 4, "parede", 1);
  assert.equal(pintada.obstaculos.find((o) => o.x === 4 && o.y === 4).tamanho, 1);
  assert.equal(cena.validar({ versao: 3, cenario: "", combate: JSON.parse(JSON.stringify(pintada)) }).combate.obstaculos[0].tamanho, 1);
  assert.throws(() => cena.pintarTerreno(combate, 4, 4, "parede", 1.5), /inválido/);
  const cobertura = cena.pintarTerreno(combate, 4, 4, "cobertura", 2);
  assert.equal(cobertura.obstaculos[0].tamanho, 2);
  assert.doesNotThrow(() => cena.validar({ versao: 3, cenario: "", combate: JSON.parse(JSON.stringify(cobertura)) }));
  assert.throws(() => cena.pintarTerreno(combate, 4, 4, "cobertura", 1.5), /inválido/);
});

test("cada hexágono tem chão e a pintura futurista persiste sem alterar obstáculos", () => {
  combateSolo.definirGrade(16, 12);
  try {
    for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) {
      assert.ok(cena.terrenos[cena.terrenoEm(combate, x, y)]);
    }
    const parede = cena.pintarTerreno(combate, 4, 4, "parede");
    const pintada = cena.pintarTerreno(parede, 4, 4, "neon");
    assert.equal(combateSolo.obstaculoEm(pintada, 4, 4), "parede");
    const salva = JSON.parse(JSON.stringify({ versao: 3, cenario: "", combate: pintada }));
    assert.equal(cena.terrenoEm(cena.validar(salva).combate, 4, 4), "neon");
    assert.throws(() => cena.validar({ ...salva, combate: { ...pintada, terrenos: [{ x: 4, y: 4, tipo: "invalido" }] } }), /terrenos/i);
  } finally { combateSolo.definirGrade(10, 8); }
});

test("recusa cenas antigas ou com combate corrompido", () => {
  assert.throws(() => cena.validar({ versao: 2, participantes: [], turno: 0, rodada: 1, cenario: "", historico: [] }), /inválidos/);
  assert.throws(() => cena.validar({ versao: 3, cenario: 1, combate }), /inválidos/);
  assert.throws(() => cena.validar({ versao: 3, cenario: "", ia: "não", combate }), /inválidos/);
  assert.throws(() => cena.validar({ versao: 3, cenario: "", combate: { ...combate, combatentes: [] } }), /inválidos/);
  assert.throws(() => cena.validar(undefined), /inválidos/);
});

test("mapa cresce para 100 criaturas e uma personagem, e suporta obstáculos e restauração", () => {
  const rng = (() => { let n = 123; return () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; }; })();
  try {
    const pequena = cena.gradeParaParticipantes(2);
    cena.configurarGrade(pequena);
    const poucos = combateSolo.gerarObstaculos(rng);
    const grade = cena.gradeParaParticipantes(101);
    assert.deepEqual(grade, { largura: 59, altura: 31 });
    cena.configurarGrade(grade);
    const obstaculos = combateSolo.gerarObstaculos(rng);
    assert.ok(grade.largura > pequena.largura && grade.altura > pequena.altura);
    assert.ok(obstaculos.length > poucos.length && obstaculos.length > 40);
    const jogador = { nome: "Heroína", nivel: 1, vida: 10, vidaMaxima: 10, defesa: 0, iniciativa: 5 };
    const inimigo = { nome: "Vigia", nivel: 1, vida: 8, vidaMaxima: 8, defesa: 0, iniciativa: 3 };
    const combateGrande = combateSolo.iniciar({ jogador, inimigos: Array.from({ length: 100 }, () => ({ ...inimigo })), obstaculos });
    assert.equal(combateGrande.combatentes.length, 101);
    assert.equal(new Set(combateGrande.combatentes.map((c) => `${c.x},${c.y}`)).size, 101);
    assert.throws(() => combateSolo.adicionarCombatentes(combateGrande, { inimigos: [inimigo] }), /limite/i);
    const salva = JSON.parse(JSON.stringify({ versao: 3, cenario: "", grade, combate: combateGrande }));
    cena.configurarGrade(salva.grade);
    assert.doesNotThrow(() => cena.validar(salva));
    assert.throws(() => cena.validar({ ...salva, grade: { largura: Number.MAX_SAFE_INTEGER + 1, altura: 18 } }), /inválidos/);
  } finally { combateSolo.definirGrade(10, 8); }
});

test("mapa novo aumenta a largura para a proporção disponível sem reduzir a altura", () => {
  const normal = cena.gradeParaParticipantes(2);
  const largo = cena.gradeParaParticipantes(2, 3);
  assert.equal(largo.altura, normal.altura);
  assert.ok(largo.largura > normal.largura);
  assert.ok((largo.largura + 0.5) / (largo.altura * 0.866 + 0.289) >= 3);
  assert.ok(cena.gradeParaParticipantes(101, 100).largura > 64);
  assert.throws(() => cena.gradeParaParticipantes(2, NaN), /Proporção/);
  assert.throws(() => cena.gradeParaParticipantes(2, Number.MAX_VALUE), /dimensões/i);
  try {
    cena.configurarGrade(largo);
    assert.doesNotThrow(() => cena.validar({ versao: 3, cenario: "", grade: largo, combate }));
  } finally { combateSolo.definirGrade(10, 8); }
});

test("tamanhos gerados partem de 36 por 18 e crescem sem teto fixo", () => {
  try {
    for (let quantidade = 0; quantidade <= combateSolo.maxCombatentes; quantidade++) {
      for (const proporcao of [0, 1, 2, 100]) {
        const grade = cena.gradeParaParticipantes(quantidade, proporcao);
        assert.ok(grade.largura >= 36);
        assert.ok(grade.altura >= 18);
        assert.doesNotThrow(() => cena.configurarGrade(grade));
      }
    }
    assert.deepEqual(cena.gradeParaParticipantes(2), { largura: 36, altura: 18 });
    assert.doesNotThrow(() => cena.configurarGrade({ largura: 1000, altura: 1000 }));
  } finally { combateSolo.definirGrade(10, 8); }
});

test("mapas salvos maiores que os novos limites continuam íntegros", () => {
  const grade = { largura: 64, altura: 25 };
  try {
    cena.configurarGrade(grade);
    const antiga = { ...combate, combatentes: combate.combatentes.map((c, i) => i ? { ...c, x: 63, y: 24 } : c),
      terrenos: [{ x: 63, y: 24, tipo: "neon" }] };
    const salva = { versao: 3, cenario: "", grade, combate: antiga };
    assert.doesNotThrow(() => cena.validar(salva));
    assert.deepEqual(cena.ampliarGrade(grade, 2), grade);
    assert.equal(cena.terrenoEm(salva.combate, 63, 24), "neon");
  } finally { combateSolo.definirGrade(10, 8); }
});
