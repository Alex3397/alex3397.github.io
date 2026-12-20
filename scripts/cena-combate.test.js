const test = require("node:test");
const assert = require("node:assert/strict");
const cena = require("./cena-combate.js");

const inicial = {
  versao: 2, turno: 0, rodada: 1, cenario: "", historico: [],
  participantes: [
    { id: "1", nome: "Heroína", lado: "aliado", vida: 10, vidaMaxima: 10, imagem: "" },
    { id: "2", nome: "Vigia", lado: "inimigo", vida: 8, vidaMaxima: 8, imagem: "" }
  ]
};

test("avança na ordem e inicia uma nova rodada", () => {
  const primeiro = cena.avancar(inicial);
  assert.equal(primeiro.turno, 1);
  assert.equal(primeiro.rodada, 1);
  assert.equal(cena.avancar(primeiro).rodada, 2);
  assert.equal(inicial.turno, 0);
});

test("dano e cura respeitam os limites sem alterar os dados originais", () => {
  const ferida = cena.aplicar(inicial, "2", "dano", 100);
  assert.equal(ferida.participantes[1].vida, 0);
  assert.match(ferida.historico[0], /8 PV/);
  const curada = cena.aplicar(ferida, "2", "cura", 100);
  assert.equal(curada.participantes[1].vida, 8);
  assert.equal(inicial.participantes[1].vida, 8);
  assert.throws(() => cena.aplicar(inicial, "ausente", "cura", 1), /alvo/);
  assert.throws(() => cena.aplicar(inicial, "2", "dano", -1), /válido/);
  assert.throws(() => cena.aplicar(inicial, "2", "dano", 1.5), /válido/);
});

test("valida participantes individuais e rejeita batalhas inválidas", () => {
  assert.throws(() => cena.validar({ ...inicial, turno: 2 }), /inválidos/);
  assert.throws(() => cena.validar({ ...inicial, participantes: [] }), /inválidos/);
  assert.throws(() => cena.validar({ ...inicial, participantes: [inicial.participantes[0], inicial.participantes[0]] }), /inválidos/);
  assert.throws(() => cena.validar({ ...inicial, participantes: [{ ...inicial.participantes[0], vida: 11 }] }), /inválidos/);
});
