const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const progresso = require("./progressao-classes.js");

const pasta = path.join(__dirname, "..", "rpg", "progressao");
const habilidades = path.join(__dirname, "..", "rpg", "equipamentos", "Habilidades");
const lerJson = (arquivo) => JSON.parse(fs.readFileSync(arquivo, "utf8"));

test("evolui separadamente os tipos de dados de dano e cura", () => {
  const resultado = progresso.habilidade("Ritual", "", "", 30,
    { isDano: true, isCura: true, quantidadeDadosDano: 1, quantidadeDadosCura: 1, tipoDados: "d12", tipoDadosCura: "d4" });
  assert.equal(resultado.tipoDados, "d14");
  assert.equal(resultado.tipoDadosCura, "d6");
});

test("aplica a progressão padrão do arquetipos.json sem alterar a base", () => {
  const base = { custo: 2, isDano: true, quantidadeDadosDano: 2, tipoDados: "d8", bonusDano: 3,
    bonusPericia: { nome: "Luta", bonus: 1 }, resistencia: { teste: "Vigor", dificuldade: 12 } };
  const esperado = [
    [1, 3, 2, "d8", 3, 1, 12], [10, 3, 2, "d8", 5, 1, 15], [30, 4, 3, "d10", 7, 2, 18],
    [59, 8, 5, "d12", 11, 3, 20], [60, 10, 6, "d14", 13, 4, 22], [100, 18, 10, "d18", 21, 6, 30], [120, 18, 10, "d18", 21, 6, 30]
  ];
  for (const [nivel, custo, quantidade, tipo, bonus, pericia, dificuldade] of esperado) {
    const resultado = progresso.habilidade("Personalizada", "", "", nivel, base);
    assert.deepEqual([resultado.custo, resultado.quantidadeDadosDano, resultado.tipoDados, resultado.bonusDano,
      resultado.bonusPericia.bonus, resultado.resistencia.dificuldade], [custo, quantidade, tipo, bonus, pericia, dificuldade]);
  }
  assert.equal(base.bonusDano, 3);
  assert.equal(base.resistencia.dificuldade, 12);
});

test("a dificuldade da progressão altera a resistência de efeitos usada no combate sem alterar a ficha", () => {
  const base = { efeitos: { resistir: { atributo: "fisico", pericia: "vigor", dificuldade: 12 } },
    resistencia: { teste: "Vigor", dificuldade: 8 } };
  const resultado = progresso.habilidade("Personalizada", "", "", 10, base);
  assert.equal(resultado.efeitos.resistir.dificuldade, 15);
  assert.equal(resultado.resistencia.dificuldade, 8);
  assert.equal(base.efeitos.resistir.dificuldade, 12);
});

test("soma os marcos da classe, o arquétipo e parte do arquivo base da habilidade", () => {
  const base = lerJson(path.join(habilidades, "despertar_carmesim.json"));
  const marcos = lerJson(path.join(pasta, "sayf.json")).habilidades.find((item) => item.nome === base.nome).marcos;
  const arquetipos = lerJson(path.join(pasta, "arquetipos.json")).progressao.marcial;
  const somar = (tabela, chave, nivel) => Object.entries(tabela)
    .filter(([marco]) => Number(marco) <= nivel).reduce((total, [, mods]) => total + (mods[chave] || 0), 0);
  const resultado = progresso.habilidade("Despertar Carmesim", "Sayf", "", 50);
  assert.equal(resultado.bonusDano, base.bonusDano + somar(marcos, "bonusDano", 50) + somar(arquetipos, "bonusDano", 50));
  assert.equal(resultado.quantidadeDadosDano, base.quantidadeDadosDano + somar(marcos, "quantidadeDadosDano", 50));
  assert.equal(resultado.custo, progresso.calcularCustoPD(resultado, somar(marcos, "custo", 50) + somar(arquetipos, "custo", 50)));
  assert.equal(progresso.habilidade("Despertar Carmesim", "Sayf", "", 1).bonusDano, base.bonusDano);
  assert.equal(resultado.persistente, true);
});

test("cada classe e subclasse tem arquivo próprio e a mesma habilidade usa base única", () => {
  const medico = progresso.habilidade("Choque do trovão", "Médico", "Oyá", 10);
  assert.equal(medico.nome, "Choque do trovão");
  assert.ok(progresso.obter("Oyá", "Médico", "Oyá")[0].marcos.length);
  assert.equal(progresso.habilidade("Choque do trovão", "Médico", "", 10), null);
  assert.ok(progresso.habilidade("Choque do trovão", "Médica", "Oya", 10));
});

test("limita o tipo de dado e não cria efeitos ausentes", () => {
  const teto = progresso.habilidade("Teste", "", "", 50, { isDano: true, quantidadeDadosDano: 1, tipoDados: "d20" });
  assert.equal(teto.tipoDados, "d20");
  const passiva = progresso.habilidade("Passiva", "Guerreiro", "Ferreiro", 50, { custo: 0, isDano: false, isCura: false });
  assert.equal(passiva.bonusDano, undefined);
  assert.equal(passiva.bonusCura, undefined);
  assert.equal(passiva.bonusArmadura, undefined);
  assert.equal(passiva.custo, 0);
  assert.equal(progresso.habilidade("Inexistente", "", "", 50), null);
});

test("expõe marcos numéricos e gera os textos apenas em JavaScript", () => {
  const marcos = progresso.obter("Coveiro", "Necromante", "Coveiro")[0].marcos;
  assert.ok(marcos.length);
  marcos.forEach(([marco, modificadores]) => {
    assert.equal(typeof marco, "number");
    assert.ok(Object.values(modificadores).every((valor) => typeof valor === "number"));
  });
  assert.deepEqual(progresso.descrever({ bonusDano: 2, quantidadeDadosDano: 1, passosTipoDados: 2, custo: -1 }),
    ["−1 PD de custo", "+2 de dano", "+1 dado de dano", "+2 passos no tipo de dado"]);
  assert.deepEqual(progresso.resumir({ custo: 3, isDano: true, quantidadeDadosDano: 2, tipoDados: "d8", bonusDano: 4,
    resistencia: { teste: "Vigor", dificuldade: 15 } }), ["Custo 3 PD", "Dano 2d8 +4", "Dificuldade 15"]);
});

test("reconhece variações de gênero por aliasesClasses sem gerar arquivos próprios", () => {
  const referencia = progresso.habilidade("Infusão de Ervas", "Druida", "Boticária", 10);
  for (const nome of ["Apotecária", "Apotecário", "Boticário"]) {
    assert.deepEqual(progresso.habilidade("Infusão de Ervas", "Druida", nome, 10), referencia);
  }
  assert.equal(progresso.arquetipo("Médica"), "suporte");
  assert.equal(progresso.arquetipo("Guerreiro"), "marcial");
  assert.equal(progresso.arquetipo("Vigia"), "marcial");
  assert.equal(progresso.arquetipo("Rememorista"), "mistico");
  assert.equal(progresso.arquetipo("Alquimista de Essências"), "suporte");
  assert.equal(progresso.arquetipo("Desconhecida"), null);
  assert.equal(progresso.arquetipo("constructor"), null);
});

test("arquetipos.json lista apenas nomes canônicos e os arquivos de classe são numéricos e consistentes", () => {
  const regras = lerJson(path.join(pasta, "arquetipos.json"));
  assert.deepEqual(Object.keys(regras.arquetipos).sort(), ["marcial", "mistico", "suporte"]);
  assert.ok(!fs.existsSync(path.join(pasta, "indice.json")));
  assert.ok(!fs.existsSync(path.join(pasta, "regras.json")));
  const aliases = Object.values(regras.aliasesClasses).flat();
  const canonicas = progresso.classesCanonicas(regras);
  assert.ok(canonicas.every((nome) => !aliases.includes(nome)));
  for (const classe of canonicas) {
    const arquivo = path.join(pasta, `${classe}.json`);
    if (!fs.existsSync(arquivo)) continue;
    const dados = lerJson(arquivo);
    assert.equal(dados.classe, classe);
    assert.equal(dados.subclasses, undefined);
    for (const habilidade of dados.habilidades) {
      assert.equal(habilidade.base, undefined);
      assert.ok(fs.existsSync(path.join(habilidades, `${progresso.arquivoHabilidade(habilidade.nome)}.json`)), habilidade.nome);
      for (const modificadores of Object.values(habilidade.marcos)) {
        assert.ok(Object.values(modificadores).every((valor) => typeof valor === "number"));
      }
    }
  }
  assert.ok(canonicas.includes("boticaria") && !canonicas.includes("boticario"));
});

test("carregar descobre as classes por arquetipos.json e ignora arquivos ausentes", async () => {
  const lidos = [];
  const original = global.fetch;
  global.fetch = async (url) => {
    lidos.push(url);
    const caminho = path.join(__dirname, "..", "rpg", url.replace(/^.*?rpg\//, ""));
    if (!fs.existsSync(caminho)) return { ok: false, status: 404 };
    return { ok: true, json: async () => lerJson(caminho) };
  };
  try {
    await progresso.carregar("/rpg/progressao/", "/rpg/equipamentos/Habilidades/");
    assert.ok(lidos.some((url) => url.endsWith("progressao/arquetipos.json")));
    assert.ok(lidos.some((url) => url.endsWith("progressao/lutador.json")));
    assert.ok(!lidos.some((url) => /boticario\.json|indice\.json|regras\.json/.test(url)));
    assert.ok(progresso.habilidade("Despertar Carmesim", "Sayf", "", 10));
  } finally {
    global.fetch = original;
  }
});

test("toda classe canônica tem progressão e a lista semArquivo não existe mais", () => {
  const regras = lerJson(path.join(pasta, "arquetipos.json"));
  assert.equal(regras.semArquivo, undefined);
  for (const classe of progresso.classesCanonicas(regras)) {
    assert.ok(fs.existsSync(path.join(pasta, `${classe}.json`)), `${classe} sem progressão`);
  }
  assert.ok(progresso.habilidade("Contra-ataque de Ringue", "Lutador", "", 30));
});

test("classes que usam semArquivo não são buscadas pelo carregador", async () => {
  const lidos = [];
  const original = global.fetch;
  global.fetch = async (url) => {
    lidos.push(url);
    if (url.endsWith("arquetipos.json")) return { ok: true, json: async () => ({ semArquivo: ["lutador"], arquetipos: { marcial: ["lutador", "guerreiro"] } }) };
    return { ok: false, status: 404 };
  };
  try {
    await progresso.carregar("/teste-sem-arquivo/", "/teste-sem-arquivo/habilidades/");
    assert.ok(lidos.some((url) => url.endsWith("guerreiro.json")));
    assert.ok(!lidos.some((url) => url.endsWith("lutador.json")));
  } finally {
    global.fetch = original;
  }
});

test("equilíbrio: cada habilidade de dano ou cura das classes fica na faixa das classes originais", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const pasta = path.join(__dirname, "..", "rpg", "progressao");
  for (const nome of fs.readdirSync(pasta).filter((f) => f.endsWith(".json") && f !== "arquetipos.json")) {
    const dados = JSON.parse(fs.readFileSync(path.join(pasta, nome), "utf8"));
    for (const h of dados.habilidades) {
      const soma = {};
      for (const marco of Object.values(h.marcos)) for (const [k, v] of Object.entries(marco)) soma[k] = (soma[k] || 0) + v;
      const rotulo = `${nome}: ${h.nome}`;
      for (const chave of ["bonusDano", "bonusCura"]) if (soma[chave]) assert.ok(soma[chave] >= 14 && soma[chave] <= 24, `${rotulo} ${chave}=${soma[chave]}`);
      for (const chave of ["quantidadeDadosDano", "quantidadeDadosCura"]) if (soma[chave]) assert.ok(soma[chave] >= 6 && soma[chave] <= 8, `${rotulo} ${chave}=${soma[chave]}`);
      for (const chave of ["passosTipoDados", "passosTipoDadosCura"]) if (soma[chave]) assert.ok(soma[chave] <= 5, `${rotulo} ${chave}=${soma[chave]}`);
      for (const chave of ["bonusPericia", "bonusAtributo"]) if (soma[chave]) assert.ok(soma[chave] <= 7, `${rotulo} ${chave}=${soma[chave]}`);
    }
  }
});
