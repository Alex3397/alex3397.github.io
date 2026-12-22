const test = require("node:test");
const assert = require("node:assert/strict");
const classes = require("./progressao-classes.js");

test("calcula o custo a partir de dados, funções e modificadores estruturados", () => {
  const habilidade = {
    custo: 4, isDano: true, quantidadeDadosDano: 2, tipoDados: "d6", bonusDano: 1,
    isCura: true, quantidadeDadosCura: 1, tipoDadosCura: "d4", bonusCura: 1,
    bonusArmadura: 2, bonusPericia: { nome: "Luta", bonus: 1 },
    alcance: 4, duracaoRodadas: 3,
    efeitos: { area: 3, condicao: "cego", remove: ["lento", "cego"], resistir: { pericia: "vigor", dificuldade: 15 } }
  };
  // 8 + 3,5 + 1 + 2 + 9 + 1 + 2 + 2 + 1 + 5 funções extras × 2 = 39,5.
  const avaliacao = classes.avaliarPoder(habilidade);
  assert.equal(avaliacao.pontos, 39.5);
  assert.equal(classes.calcularCustoPD(habilidade), 10);
  assert.equal(classes.calcularCustoPD(habilidade, -2), 8);
  assert.equal(classes.calcularCustoPD(habilidade, -100), 1);
});

test("custo da invocação usa uma criatura com vida integral e ignora parâmetros antigos", () => {
  const habilidade = { custo: 2, alcance: 4, duracaoRodadas: 3,
    invocacao: { modelo: "clone", quantidade: 2, alcance: 4, duracaoTurnos: 3, vidaFixa: 30, percentualVida: 100 } };
  // Uma criatura com vida integral, alcance 4 da habilidade e duração persistente.
  assert.equal(classes.avaliarPoder(habilidade).pontos, 17);
  assert.equal(classes.calcularCustoPD(habilidade), 5);
  assert.equal(classes.avaliarPoder({ custo: 1, invocacao: { modelo: "clone", quantidade: 1, percentualVida: 50 } }).pontos, 16.25);
});

test("mantém passivas legadas e permite declarar uma habilidade ativa de custo zero", () => {
  const base = { custo: 0, isDano: true, quantidadeDadosDano: 1, tipoDados: "d6" };
  assert.equal(classes.calcularCustoPD(base), 0);
  assert.equal(classes.calcularCustoPD({ ...base, tipoCusto: "ativo" }), 1);
  assert.equal(classes.calcularCustoPD({ ...base, custo: 3, tipoCusto: "passivo" }), 0);
  assert.equal(classes.calcularCustoPD({ custo: 0, tipoCusto: "ativo", isDano: false }), 0);
  assert.equal(classes.calcularCustoPD({ custo: 7 }), 7);
});

test("progressão recalcula após os passos dos dados, sem modificar a base", () => {
  const base = { custo: 2, isDano: true, quantidadeDadosDano: 2, tipoDados: "d8", bonusDano: 3 };
  const antes = classes.habilidade("Personalizada", "", "", 1, base);
  const depois = classes.habilidade("Personalizada", "", "", 30, base);
  assert.equal(antes.custo, classes.calcularCustoPD(antes));
  assert.equal(depois.custo, classes.calcularCustoPD(depois));
  assert.ok(depois.custo > antes.custo);
  assert.equal(base.tipoDados, "d8");
  assert.equal(base.custo, 2);
});

test("aplica o risco antes dos modificadores diretos, sem reduzir passivas abaixo de zero", () => {
  const base = { custo: 5, isDano: true, quantidadeDadosDano: 4, tipoDados: "d8", riscoCusto: "alto" };
  assert.equal(classes.calcularCustoPD(base), 3);
  assert.equal(classes.calcularCustoPD(base, -1), 2);
  assert.equal(classes.calcularCustoPD({ ...base, tipoCusto: "passivo" }, 5), 0);
  assert.throws(() => classes.calcularCustoPD({ ...base, riscoCusto: "desconhecido" }), /Risco/);
});

test("dado de cura legado recebe seus próprios passos mesmo quando antes compartilhava o dado de dano", () => {
  const resultado = classes.habilidade("Cura personalizada", "", "", 30,
    { custo: 1, isDano: false, isCura: true, quantidadeDadosCura: 1, tipoDados: "d6" });
  assert.equal(resultado.tipoDadosCura, "d8");
  assert.equal(resultado.custo, classes.calcularCustoPD(resultado));
});

test("ação de combate respeita a passiva em texto mesmo quando os detalhes têm custo antigo", () => {
  const equipamento = require("./equipamento-solo.js");
  const fonte = { tipo: "Personagem", dados: { identificacao: { nivel: "1" },
    habilidades: [{ nome: "Aura", custo: "Passiva", detalhes: {
      nome: "Aura", custo: 5, persistente: true, isDano: true, quantidadeDadosDano: 1, tipoDados: "d6"
    } }] } };
  assert.equal(equipamento.persistentes(fonte.dados)[0].custo, 0);
  assert.equal(equipamento.acoes(fonte).find((acao) => acao.nome === "Aura").custoPD, 0);
});
