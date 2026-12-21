const test = require("node:test");
const assert = require("node:assert/strict");
const voz = require("./voz-solo.js");

const cmd = (texto, contexto) => voz.interpretar(texto, contexto);

test("vista: narrativa por padrão, exploração e combate só fora da cena", () => {
  assert.equal(voz.escolherVista({}), "narrativa");
  assert.equal(voz.escolherVista({ explorando: true }), "mapa");
  assert.equal(voz.escolherVista({ explorando: true, calabouco: true }), "calabouco");
  assert.equal(voz.escolherVista({ explorando: false, combate: true, calabouco: true }), "combate");
});

test("comandos de vista e leitura", () => {
  assert.deepEqual(cmd("Explorar"), { tipo: "vista", vista: "exploracao" });
  assert.deepEqual(cmd("voltar para a narrativa"), { tipo: "vista", vista: "narrativa" });
  assert.equal(cmd("ler a cena").tipo, "narrar");
  assert.equal(cmd("como estou?").tipo, "status");
  assert.equal(cmd("ajuda").tipo, "ajuda");
});

test("oráculo reconhece a chance e a pergunta", () => {
  assert.deepEqual(cmd("oráculo improvável, o guarda está dormindo?"), { tipo: "oraculo", chance: "improvavel", pergunta: "o guarda esta dormindo" });
  assert.equal(cmd("perguntar ao oráculo quase certo").chance, "quase-certo");
  assert.equal(cmd("oráculo qualquer coisa").chance, "cinquenta");
});

test("marcadores, direções e descanso", () => {
  assert.deepEqual(cmd("falar com o segundo"), { tipo: "marcador", acao: "falar", n: 2 });
  assert.deepEqual(cmd("enfrentar 3"), { tipo: "marcador", acao: "enfrentar", n: 3 });
  assert.deepEqual(cmd("ir para o número dois"), { tipo: "marcador", acao: "mover", n: 2 });
  assert.deepEqual(cmd("mover para o norte 2 casas"), { tipo: "direcao", dx: 0, dy: -1, passos: 2 });
  assert.deepEqual(cmd("descanso longo"), { tipo: "descanso", nivel: "longo" });
  assert.equal(cmd("finalizar cena perdi o controle").controle, false);
  assert.equal(cmd("finalizar cena mantive o controle").controle, true);
  assert.equal(cmd("finalizar cena").controle, null);
  assert.deepEqual(cmd("usar kit médico"), { tipo: "usar-item", nome: "kit medico" });
  assert.deepEqual(cmd("clicar em testar caos manualmente"), { tipo: "botao", nome: "testar caos manualmente" });
});

test("combate: atacar, usar ação e encerrar turno só em combate", () => {
  const c = { vista: "combate" };
  assert.deepEqual(cmd("atacar inimigo 2", c), { tipo: "atacar", alvo: 2 });
  assert.deepEqual(cmd("usar espada no inimigo 1", c), { tipo: "usar", nome: "espada", alvo: 1 });
  assert.equal(cmd("encerrar turno", c).tipo, "fim-turno");
  assert.equal(cmd("aproximar do inimigo 2", c).tipo, "aproximar");
  assert.notEqual(cmd("atacar", { vista: "narrativa" }).tipo, "atacar");
});

test("calabouço e desconhecidos", () => {
  assert.deepEqual(cmd("ir para a sala 3", { calabouco: true }), { tipo: "sala", acao: "ir", n: 3 });
  assert.equal(cmd("blá blá").tipo, "desconhecido");
  assert.equal(cmd("   "), null);
});

test("escolher opção de diálogo por voz", () => {
  const rotulos = ["Mantive o controle", "Perdi o controle"];
  assert.equal(voz.escolherOpcao("perdi o controle", rotulos), 1);
  assert.equal(voz.escolherOpcao("confirmar", rotulos), 0);
  assert.equal(voz.escolherOpcao("segunda", rotulos), 1);
  assert.equal(voz.escolherOpcao("cancelar", rotulos), 2);
  assert.equal(voz.escolherOpcao("banana", rotulos), -1);
});

test("textos narrados", () => {
  const texto = voz.narrativa({ cena: 2, local: "Raízes", objetivo: "achar a fonte", entradas: [{ texto: "Você chegou" }, { texto: "Ouviu um ruído." }] });
  assert.match(texto, /^Cena 2, Raízes\. Objetivo: achar a fonte\. Você chegou\. Ouviu um ruído\.$/);
  assert.match(voz.narrativa({ cena: 1, entradas: [] }), /Nada aconteceu ainda/);
  assert.equal(voz.descreverMarcadores([], { x: 0, y: 0 }), "Não há nada de interesse por perto.");
  assert.match(voz.descreverMarcadores([{ rotulo: "Lobo", x: 2, y: 1 }], { x: 0, y: 0 }), /^1: Lobo, a 3 passos\.$/);
});
