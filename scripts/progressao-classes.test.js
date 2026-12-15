const test = require("node:test");
const assert = require("node:assert/strict");
const progresso = require("./progressao-classes.js");
const path = require("node:path");

test("evolui separadamente os tipos de dados de dano e cura", () => {
  const resultado = progresso.habilidade("Ritual", "", "", 30,
    { isDano: true, isCura: true, quantidadeDadosDano: 1, quantidadeDadosCura: 1, tipoDados: "d12", tipoDadosCura: "d4" });
  assert.equal(resultado.tipoDados, "d14");
  assert.equal(resultado.tipoDadosCura, "d6");
});

test("aplica a tabela universal em cada faixa sobre a base sem alterá-la", () => {
  const base = { custo: 2, isDano: true, quantidadeDadosDano: 2, tipoDados: "d8", bonusDano: 3,
    bonusPericia: { nome: "Luta", bonus: 1 }, resistencia: { teste: "Vigor", dificuldade: 12 } };
  const esperado = [
    [1, 2, "d8", 3, 1, 12], [10, 2, "d8", 5, 1, 15], [20, 3, "d8", 5, 2, 15],
    [30, 3, "d10", 7, 2, 18], [40, 4, "d10", 9, 3, 18], [50, 5, "d12", 11, 3, 20],
    [59, 5, "d12", 11, 3, 20], [60, 6, "d14", 13, 4, 22],
    [70, 7, "d14", 15, 4, 24], [80, 8, "d16", 17, 5, 26],
    [90, 9, "d16", 19, 5, 28], [100, 10, "d18", 21, 6, 30],
    [120, 10, "d18", 21, 6, 30]
  ];
  for (const [nivel, quantidade, tipo, bonus, pericia, dificuldade] of esperado) {
    const resultado = progresso.habilidade("Personalizada", "", "", nivel, base);
    assert.deepEqual([resultado.quantidadeDadosDano, resultado.tipoDados, resultado.bonusDano,
      resultado.bonusPericia.bonus, resultado.resistencia.dificuldade], [quantidade, tipo, bonus, pericia, dificuldade]);
  }
  assert.equal(base.bonusDano, 3);
  assert.equal(base.resistencia.dificuldade, 12);
});

test("aplica arquétipos de classe e subclasse, inclusive iguais, e limita custo e tipo", () => {
  const marcial = progresso.habilidade("Corte", "Guerreiro", "", 50,
    { custo: 2, isDano: true, quantidadeDadosDano: 2, tipoDados: "d8", bonusDano: 3 });
  assert.deepEqual([marcial.quantidadeDadosDano, marcial.tipoDados, marcial.bonusDano, marcial.custo], [5, "d12", 13, 1]);
  const mistico = progresso.habilidade("Toque da Podridão", "Necromante", "Coveiro", 50);
  assert.equal(mistico.resistencia.dificuldade, 24);
  assert.equal(progresso.habilidade("Espiral da Colheita", "Necromante", "Coveiro", 50).tipoDados, "d16");
  const suporte = progresso.habilidade("Infusão de Ervas", "Druida", "Boticária", 50);
  assert.deepEqual([suporte.quantidadeDadosCura, suporte.tipoDados, suporte.bonusCura], [5, "d10", 13]);
  const misto = progresso.habilidade("Golpe de Bigorna", "Guerreiro", "Ferreiro", 30);
  assert.deepEqual([misto.quantidadeDadosDano, misto.tipoDados, misto.bonusDano, misto.custo], [3, "d12", 11, 1]);
  const teto = progresso.habilidade("Teste", "", "", 50, { isDano: true, quantidadeDadosDano: 1, tipoDados: "d20" });
  assert.equal(teto.tipoDados, "d20");
});

test("não cria efeitos ausentes e preserva marcos narrativos na visualização", () => {
  const passiva = progresso.habilidade("Passiva", "Guerreiro", "Ferreiro", 50, { custo: 0, isDano: false, isCura: false });
  assert.equal(passiva.bonusDano, undefined);
  assert.equal(passiva.bonusCura, undefined);
  assert.equal(passiva.bonusArmadura, undefined);
  assert.equal(passiva.custo, 0);
  const cura = progresso.habilidade("Cura", "Druida", "Boticária", 50, {
    isCura: true, bonusCura: 3, bonusArmadura: 0, resistencia: { teste: "", dificuldade: 0 }
  });

  assert.equal(cura.bonusArmadura, 0);
  assert.equal(cura.resistencia.dificuldade, 0);
  assert.equal(progresso.habilidade("Inexistente", "", "", 50), null);
  const circulo = progresso.obter("Druida", "Druida", "Boticária")[0];
  assert.match(circulo.marcos.find(([nivel]) => nivel === 40)[1], /inimigos presos/i);
  assert.doesNotMatch(circulo.marcos.find(([nivel]) => nivel === 50)[1], /6d10/);
  assert.match(circulo.marcos.find(([nivel]) => nivel === 100)[1], /\+18 ao bônus fixo/);
});

test("reconhece Apotecária e variantes de Boticária na progressão", () => {
  const referencia = progresso.habilidade("Infusão de Ervas", "Druida", "Boticária", 10);
  for (const nome of ["Apotecária", "Apotecário", "Boticário"]) {
    const habilidade = progresso.habilidade("Infusão de Ervas", "Druida", nome, 10);
    assert.deepEqual(habilidade, referencia);
    assert.ok(progresso.obter(nome, "Druida", nome));
  }
  assert.equal(referencia.bonusPericia.nome, "Medicina");
  assert.equal(referencia.bonusAtributo.nome, "Mente");
});

test("identifica arquétipos e deixa nomes desconhecidos sem classificação", () => {
  assert.equal(progresso.arquetipo("Guerreiro"), "marcial");
  assert.equal(progresso.arquetipo("Druida"), "mistico");
  assert.equal(progresso.arquetipo("Apotecária"), "suporte");
  assert.equal(progresso.arquetipo("Rememorista"), "mistico");
  assert.equal(progresso.arquetipo("Alquimista de Essências"), "suporte");
  assert.equal(progresso.arquetipo("Desconhecida"), null);
  assert.equal(progresso.arquetipo("constructor"), null);
});

test("aplica os arquétipos da Maya aos efeitos de resistência e cura", () => {
  const habilidade = progresso.habilidade("Teste", "Rememorista", "Alquimista", 10, {
    isCura: true, bonusCura: 4, resistencia: { teste: "Mente", dificuldade: 12 }
  });
  assert.equal(habilidade.bonusCura, 8);
  assert.equal(habilidade.resistencia.dificuldade, 17);
});

test("mantém as duas opções de perícia do Toque da Podridão na base local", () => {
  const habilidade = progresso.habilidade("Toque da Podridão", "Necromante", "Coveiro", 20);
  assert.equal(habilidade.bonusPericia.nome, "Luta ou Bruxaria");
  assert.equal(habilidade.bonusPericia.bonus, 4);
});

test("lê a progressão dos JSONs de rpg/progressao e cada classe do índice tem arquivo", () => {
  const fs = require("node:fs");
  const pasta = path.join(__dirname, "..", "rpg", "progressao");
  const { classes } = JSON.parse(fs.readFileSync(path.join(pasta, "indice.json"), "utf8"));
  assert.ok(classes.length > 0);
  for (const classe of classes) {
    const dados = JSON.parse(fs.readFileSync(path.join(pasta, `${classe}.json`), "utf8"));
    assert.equal(dados.classe, classe);
    assert.ok(dados.subclasses.every((entrada) => entrada.nome && entrada.base && entrada.marcos.length));
    assert.ok(progresso.obter(classe, classe, ""));
  }
});

test("progressão e arquétipo personalizados substituem os padrões e podem ser restaurados", () => {
  const memoria = {};
  global.localStorage = { getItem: (k) => memoria[k] ?? null, setItem: (k, v) => { memoria[k] = v; } };
  try {
    progresso.personalizar("Azar", { arquetipo: "mistico", habilidades: [{ nome: "Sorte", marcos: { 10: "Rola de novo." } }] });
    assert.equal(progresso.arquetipo("Azar"), "mistico");
    const [habilidade] = progresso.obter("Azar", "Azar", "");
    assert.equal(habilidade.nome, "Sorte");
    assert.deepEqual(habilidade.marcos[0], [10, "Rola de novo. Místico: +2 à dificuldade de resistência."]);
    progresso.personalizar("Azar", null);
    assert.equal(progresso.obter("Azar", "Azar", ""), null);
  } finally {
    delete global.localStorage;
  }
});

test("publica a personalização em personalizadas.json preservando as demais entradas", async () => {
  const memoria = {};
  global.localStorage = { getItem: (k) => memoria[k] ?? null, setItem: (k, v) => { memoria[k] = v; } };
  try {
    const existente = { outra: { arquetipo: "marcial", habilidades: [] } };
    let conteudo = Buffer.from(JSON.stringify(existente)).toString("base64");
    const envios = [];
    const buscar = async (url, opcoes = {}) => {
      if (opcoes.method === "PUT") { envios.push(JSON.parse(opcoes.body)); conteudo = envios.at(-1).content; return { ok: true }; }
      return { ok: true, json: async () => ({ sha: "abc", content: conteudo }) };
    };
    progresso.personalizar("Azar", { arquetipo: "mistico", habilidades: [] });
    await progresso.publicar("Azar", "token", buscar);
    const gravado = JSON.parse(Buffer.from(envios[0].content, "base64").toString());
    assert.equal(envios[0].sha, "abc");
    assert.deepEqual(Object.keys(gravado).sort(), ["azar", "outra"]);
    assert.equal(progresso.arquetipo("Azar"), "mistico");
    progresso.personalizar("Azar", null);
    await progresso.publicar("Azar", "token", buscar);
    assert.deepEqual(Object.keys(JSON.parse(Buffer.from(envios[1].content, "base64").toString())), ["outra"]);
    await assert.rejects(progresso.publicar("Azar", "", buscar));
  } finally {
    delete global.localStorage;
  }
});

test("sincroniza trazendo o remoto e publicando só o que está pendente", async () => {
  const memoria = {};
  global.localStorage = { getItem: (k) => memoria[k] ?? null, setItem: (k, v) => { memoria[k] = v; } };
  try {
    const remoto = { outra: { arquetipo: "marcial", habilidades: [] } };
    const conteudo = Buffer.from(JSON.stringify(remoto)).toString("base64");
    let envios = 0;
    const buscar = async (url, opcoes = {}) => {
      if (opcoes.method === "PUT") { envios += 1; return { ok: true }; }
      return { ok: true, json: async () => ({ sha: "abc", content: conteudo }) };
    };
    assert.deepEqual(await progresso.sincronizar("token", buscar), { publicadas: 0 });
    assert.equal(envios, 0);
    assert.equal(progresso.arquetipo("Outra"), "marcial");
    progresso.personalizar("Azar", { arquetipo: "mistico", habilidades: [] });
    assert.deepEqual(await progresso.sincronizar("token", buscar), { publicadas: 1 });
    assert.equal(envios, 1);
    await assert.rejects(progresso.sincronizar("", buscar));
  } finally {
    delete global.localStorage;
  }
});
