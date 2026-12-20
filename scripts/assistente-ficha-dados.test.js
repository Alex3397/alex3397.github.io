const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const dados = require("./assistente-ficha-dados.js");
const progressao = require("./progressao-ficha.js");
const equipamentosFicha = vm.runInNewContext(
  `${fs.readFileSync(path.join(__dirname, "equipamentos-ficha.js"), "utf8")};equipamentosFicha`, {}
);

function gerador(semente = 1) {
  let estado = semente;
  return () => {
    estado = (estado * 1664525 + 1013904223) % 4294967296;
    return estado / 4294967296;
  };
}

test("converte o valor de atributo ou perícia nos dados e bônus da ficha", () => {
  assert.deepEqual(dados.dadosDoValor(4), { quantidade: 2, lados: 4, bonus: 1, texto: "2d4" });
  assert.equal(dados.dadosDoValor(8).texto, "3d8");
  assert.equal(dados.dadosDoValor(20).bonus, 6);
  assert.throws(() => dados.dadosDoValor(5));
});

test("o sorteio respeita os passos e o teto de perícia do nível", () => {
  for (let semente = 1; semente <= 30; semente += 1) {
    const aleatorio = gerador(semente);
    const atributos = dados.sortearAtributos(1, aleatorio, "marcial");
    const pericias = dados.sortearPericias(1, aleatorio, "mistico");
    const situacao = progressao.analisar(1, atributos, pericias);
    assert.equal(situacao.atributos.restantes, 0);
    assert.equal(situacao.pericias.restantes, 0);
    assert.equal(situacao.irregular, false);
    assert.ok(Math.max(...Object.values(pericias)) <= 10);
  }
  const nivel50 = dados.sortearPericias(50, gerador(3));
  assert.equal(progressao.analisar(50, dados.sortearAtributos(50, gerador(4)), nivel50).irregular, false);
});

test("um personagem sorteado é válido e calcula Vida e Determinação como a ficha", () => {
  const personagem = dados.sortearPersonagem({ nivel: 1, tema: "idilico", aleatorio: gerador(7) });
  assert.deepEqual(personagem.recursos,
    progressao.calcularRecursos(1, personagem.atributos, personagem.pericias));
  assert.equal(personagem.defesa, 0);
  assert.equal(personagem.habilidades.length, 4);
  assert.ok(personagem.nome.length > 3);
});

test("armas e rituais sorteados passam na validação dos equipamentos da ficha", () => {
  for (let semente = 1; semente <= 40; semente += 1) {
    const aleatorio = gerador(semente);
    const { arma } = dados.sortearArma({ aleatorio });
    const { ritual } = dados.sortearRitual({ aleatorio });
    const equipamentos = { ...equipamentosFicha.vazio(), armas: [arma], rituais: [ritual] };
    assert.equal(equipamentosFicha.valido(equipamentos), true, JSON.stringify({ arma, ritual }));
  }
});

test("o custo sugerido cresce com o poder e o risco aceito o reduz", () => {
  const fraca = { isDano: true, quantidadeDadosDano: 1, tipoDados: "d6", bonusDano: 0 };
  const forte = { isDano: true, quantidadeDadosDano: 4, tipoDados: "d12", bonusDano: 16, persistente: true, efeito: "Aura" };
  assert.ok(dados.avaliarPoder(forte).custoBase > dados.avaliarPoder(fraca).custoBase);
  assert.equal(dados.avaliarPoder({}).custoBase, 0);
  assert.equal(dados.avaliarPoder(forte).nivelRisco, "alto");
  const base = dados.aplicarRisco(forte, "nenhum", gerador());
  const alto = dados.aplicarRisco(forte, "alto", gerador());
  assert.ok(alto.custo < base.custo);
  assert.equal(base.consequencia, "");
  assert.ok(alto.consequencia.length > 0);
});

test("habilidades sorteadas trazem custo coerente com a avaliação", () => {
  for (let semente = 1; semente <= 40; semente += 1) {
    const { detalhes } = dados.sortearPoder({ aleatorio: gerador(semente) });
    assert.equal(detalhes.custo, dados.avaliarPoder(detalhes).custoBase);
    assert.ok(detalhes.nome && detalhes.descricao);
  }
});

test("só sugere do catálogo quando há mais de 50 itens e prioriza o tema da classe", () => {
  const itens = Array.from({ length: 60 }, (_, i) => ({ nome: `Item ${i}`, descricao: "genérico" }));
  assert.deepEqual(dados.sugerirDoCatalogo(itens.slice(0, 50), { classe: "Coveiro" }), []);
  itens[42] = { nome: "Pá de coveiro", descricao: "Uma pá usada na colheita de tumbas" };
  assert.equal(dados.sugerirDoCatalogo(itens, { classe: "Coveiro" })[0].nome, "Pá de coveiro");
});

test("lista as pendências da ficha incompleta", () => {
  const chaves = (estado) => dados.pendencias(estado).map((p) => p.chave);
  const estado = {
    nome: "", nivel: "1", classe: "", subclasse: "", temRetrato: false,
    atributos: dados.atributosBase(), pericias: dados.periciasBase(),
    habilidades: [{ nome: "Golpe", custo: "", descricao: "" }]
  };
  assert.deepEqual(chaves(estado), ["nome", "classe", "subclasse", "retrato", "atributos", "pericias",
    "habilidade:0:custo", "habilidade:0:descricao"]);
});

test("todo campo e perícia da ficha tem explicação completa", () => {
  const exigidos = ["nome", "nivel", "classe", "subclasse", "retrato", "fisico", "mente", "emocao", "pericias",
    "vida", "determinacao", "defesa", "habilidades", "habilidade-nome", "habilidade-custo", "habilidade-descricao"];
  [...exigidos, ...dados.PERICIAS.map((p) => `pericia:${p.chave}`)].forEach((chave) => {
    const ajuda = dados.ajudaDe(chave);
    assert.ok(ajuda, chave);
    ["resumo", "serve", "naFicha", "influencia"].forEach((parte) => assert.ok(ajuda[parte], `${chave}.${parte}`));
  });
});

test("classe e subclasse sorteadas são sempre uma única palavra", () => {
  dados.CLASSES.forEach((classe) => [classe.nome, ...classe.subclasses].forEach((nome) => assert.match(nome, /^\S+$/, nome)));
  for (let i = 0; i < 30; i += 1) {
    const personagem = dados.sortearPersonagem({ nivel: 1 });
    assert.match(personagem.classe, /^\S+$/);
    assert.match(personagem.subclasse, /^\S+$/);
  }
});

test("sortear um campo muda só aquele campo e todos os campos têm explicação", () => {
  ["habilidade", "arma", "ritual"].forEach((tipo) => {
    dados.CAMPOS[tipo].forEach((def) => {
      assert.ok(dados.ajudaDe(def.ajuda), `${tipo}:${def.caminho}`);
      const item = tipo === "arma" ? dados.sortearArma({}).arma : dados.sortearPoder({}).detalhes;
      const antes = JSON.parse(JSON.stringify(item));
      dados.sortearCampo(tipo, def.caminho, item, { tema: "idilico" });
      const depois = JSON.parse(JSON.stringify(item));
      const mudou = Object.keys({ ...antes, ...depois }).filter((k) => JSON.stringify(antes[k]) !== JSON.stringify(depois[k]));
      assert.ok(mudou.every((k) => k === def.caminho.split(".")[0]), `${tipo}:${def.caminho} alterou ${mudou}`);
    });
  });
  const ritual = dados.sortearPoder({}).detalhes;
  ritual.resistencia = null;
  dados.sortearCampo("ritual", "resistencia.pericia", ritual, {});
  assert.ok(ritual.resistencia.pericia);
});
